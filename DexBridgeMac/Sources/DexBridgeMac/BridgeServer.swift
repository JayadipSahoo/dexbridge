import Foundation
import Network
import os

enum ListenerStatus: Equatable, Sendable {
    case stopped
    case starting
    case advertising(serviceName: String)
    case failed(String)

    var label: String {
        switch self {
        case .stopped: return "Stopped"
        case .starting: return "Starting…"
        case .advertising: return "Listening on :\(BridgeProtocol.port)"
        case .failed(let reason): return "Failed: \(reason)"
        }
    }
}

/// Bonjour-advertised TCP server for the `_dexbridge._tcp` signaling protocol.
///
/// All networking runs on a private serial queue. Validated requests are handed to
/// `requestHandler` (the main-actor session coordinator), whose ack is written back
/// before the connection is closed.
final class BridgeServer: @unchecked Sendable {
    typealias RequestHandler = @Sendable (ConnectRequest) async -> AckResponse
    typealias StatusHandler = @Sendable (ListenerStatus) -> Void

    private static let maxConcurrentConnections = 8
    private static let restartDelay: TimeInterval = 5

    private let queue = DispatchQueue(label: "com.local.dexbridge.server")
    private let log = Logger(subsystem: "com.local.dexbridge.mac", category: "BridgeServer")
    private let requestHandler: RequestHandler
    private let statusHandler: StatusHandler

    private var listener: NWListener?
    private var connections: [ObjectIdentifier: FramedConnection] = [:]
    private var serviceName = ""
    private var wantsRunning = false

    init(requestHandler: @escaping RequestHandler, statusHandler: @escaping StatusHandler) {
        self.requestHandler = requestHandler
        self.statusHandler = statusHandler
    }

    func start(serviceName: String) {
        queue.async {
            self.serviceName = serviceName
            self.wantsRunning = true
            self.startListener()
        }
    }

    func stop() {
        queue.async {
            self.wantsRunning = false
            self.listener?.cancel()
            self.listener = nil
            self.connections.values.forEach { $0.cancel() }
            self.connections.removeAll()
            self.statusHandler(.stopped)
        }
    }

    private func startListener() {
        guard wantsRunning, listener == nil else { return }
        statusHandler(.starting)

        let parameters = NWParameters.tcp
        parameters.includePeerToPeer = true
        parameters.allowLocalEndpointReuse = true

        let listener: NWListener
        do {
            listener = try NWListener(using: parameters, on: NWEndpoint.Port(rawValue: BridgeProtocol.port)!)
        } catch {
            statusHandler(.failed(error.localizedDescription))
            scheduleRestart()
            return
        }
        listener.service = NWListener.Service(name: serviceName, type: BridgeProtocol.serviceType)

        listener.stateUpdateHandler = { [weak self, weak listener] state in
            guard let self, let listener else { return }
            switch state {
            case .ready:
                self.log.info("Listening on port \(BridgeProtocol.port, privacy: .public)")
                self.statusHandler(.advertising(serviceName: self.serviceName))
            case .failed(let error):
                self.log.error("Listener failed: \(error.localizedDescription, privacy: .public)")
                self.statusHandler(.failed(error.localizedDescription))
                listener.cancel()
                if self.listener === listener { self.listener = nil }
                self.scheduleRestart()
            case .waiting(let error):
                self.statusHandler(.failed("Waiting for network: \(error.localizedDescription)"))
            default:
                break
            }
        }
        listener.newConnectionHandler = { [weak self] connection in
            self?.accept(connection)
        }
        self.listener = listener
        listener.start(queue: queue)
    }

    private func scheduleRestart() {
        queue.asyncAfter(deadline: .now() + Self.restartDelay) { [weak self] in
            self?.startListener()
        }
    }

    private func accept(_ nwConnection: NWConnection) {
        guard connections.count < Self.maxConcurrentConnections else {
            nwConnection.cancel()
            return
        }
        let connection = FramedConnection(
            connection: nwConnection,
            queue: queue,
            requestHandler: requestHandler,
            onClose: { [weak self] id in self?.connections[id] = nil }
        )
        connections[connection.id] = connection
        connection.start()
    }
}

/// One signaling exchange: read a single `\n`-terminated frame (max 4 KB), reply with one ack line, close.
/// All mutable state is touched only on the server's serial queue.
private final class FramedConnection: @unchecked Sendable {
    private static let frameTimeout: TimeInterval = 5
    private static let drainTimeout: TimeInterval = 2
    private static let maxDrainBytes = 64 * 1024

    let id: ObjectIdentifier
    private let connection: NWConnection
    private let queue: DispatchQueue
    private let requestHandler: BridgeServer.RequestHandler
    private let onClose: (ObjectIdentifier) -> Void
    private let log = Logger(subsystem: "com.local.dexbridge.mac", category: "Connection")

    private var buffer = Data()
    private var responded = false
    private var closed = false
    private var drainedBytes = 0

    init(
        connection: NWConnection,
        queue: DispatchQueue,
        requestHandler: @escaping BridgeServer.RequestHandler,
        onClose: @escaping (ObjectIdentifier) -> Void
    ) {
        self.connection = connection
        self.queue = queue
        self.requestHandler = requestHandler
        self.onClose = onClose
        self.id = ObjectIdentifier(connection)
    }

    func start() {
        connection.stateUpdateHandler = { [weak self] state in
            switch state {
            case .ready:
                self?.peerCheckAndRead()
            case .failed, .cancelled:
                self?.finish()
            default:
                break
            }
        }
        connection.start(queue: queue)
        queue.asyncAfter(deadline: .now() + Self.frameTimeout) { [weak self] in
            guard let self, !self.responded, !self.closed else { return }
            self.respond(AckResponse(.error, "Timed out waiting for request"))
        }
    }

    func cancel() {
        connection.cancel()
    }

    private func peerCheckAndRead() {
        if case .hostPort(let host, _) = connection.endpoint, !AddressPolicy.isLocal(host) {
            log.notice("Rejected non-local peer")
            respond(AckResponse(.error, "Only local-network clients are allowed"))
            return
        }
        readFrame()
    }

    private func readFrame() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: BridgeProtocol.maxFrameBytes) { [weak self] data, _, isComplete, error in
            guard let self, !self.responded else { return }
            if let data, !data.isEmpty {
                self.buffer.append(data)
            }

            if let newline = self.buffer.firstIndex(of: 0x0A) {
                var line = self.buffer[self.buffer.startIndex..<newline]
                if line.last == 0x0D { line = line.dropLast() }
                guard line.count <= BridgeProtocol.maxFrameBytes else {
                    self.respond(AckResponse(.error, "Payload too large"))
                    return
                }
                self.handle(line: Data(line))
            } else if self.buffer.count > BridgeProtocol.maxFrameBytes {
                self.respond(AckResponse(.error, "Payload too large"))
            } else if isComplete || error != nil {
                self.connection.cancel()
            } else {
                self.readFrame()
            }
        }
    }

    private func handle(line: Data) {
        switch BridgeProtocol.parse(line: line) {
        case .failure(let error):
            log.notice("Rejected request: \(error.message, privacy: .public)")
            respond(AckResponse(.error, error.message))
        case .success(let request):
            responded = true
            let handler = requestHandler
            Task { [weak self] in
                let ack = await handler(request)
                self?.queue.async { self?.send(ack) }
            }
        }
    }

    private func respond(_ ack: AckResponse) {
        guard !closed else { return }
        responded = true
        send(ack)
    }

    /// Writes the ack with FIN, then drains unread input so the peer receives the ack instead of a TCP RST.
    private func send(_ ack: AckResponse) {
        guard !closed else { return }
        connection.send(
            content: ack.encodedLine(),
            contentContext: .finalMessage,
            isComplete: true,
            completion: .contentProcessed { [weak self] _ in
                guard let self else { return }
                self.queue.asyncAfter(deadline: .now() + Self.drainTimeout) { [weak self] in
                    self?.connection.cancel()
                }
                self.drain()
            }
        )
    }

    private func drain() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16 * 1024) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            self.drainedBytes += data?.count ?? 0
            if isComplete || error != nil || self.drainedBytes > Self.maxDrainBytes {
                self.connection.cancel()
            } else {
                self.drain()
            }
        }
    }

    private func finish() {
        guard !closed else { return }
        closed = true
        connection.stateUpdateHandler = nil
        onClose(id)
    }
}
