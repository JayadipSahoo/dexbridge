import Foundation
import Network

enum BridgeMode: String, Codable, CaseIterable, Identifiable, Sendable {
    case dex
    case mirror

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .dex: return "DeX Desktop"
        case .mirror: return "Screen Mirror"
        }
    }
}

enum DisplayPreset: String, Codable, CaseIterable, Identifiable, Sendable {
    case smooth
    case retina
    case flex

    var id: String { rawValue }

    var label: String {
        switch self {
        case .smooth: return "1080p"
        case .retina: return "1440p Retina"
        case .flex: return "Flex Window"
        }
    }
}

/// Wire format sent by the Android companion (one `\n`-terminated UTF-8 JSON line).
struct ConnectRequestPayload: Decodable {
    let version: Int
    let type: String
    let mode: String
    let ip: String
    let port: Int
    let deviceName: String?
    let preset: String?
}

/// A request that passed validation. Only values of this type ever reach `Process` arguments.
struct ConnectRequest: Equatable, Sendable {
    let mode: BridgeMode
    let device: DeviceEndpoint
    let preset: DisplayPreset?
}

struct DeviceEndpoint: Equatable, Hashable, Sendable {
    let host: String
    let port: Int
    let name: String
    let isIPv6: Bool

    /// adb serial (`ip:port`, IPv6 hosts bracketed).
    var serial: String {
        isIPv6 ? "[\(host)]:\(port)" : "\(host):\(port)"
    }
}

enum AckStatus: String, Encodable, Sendable {
    case accepted
    case busy
    case error
}

struct AckResponse: Encodable, Sendable {
    let version: Int
    let type: String
    let status: AckStatus
    let message: String

    init(_ status: AckStatus, _ message: String) {
        self.version = BridgeProtocol.version
        self.type = "ack"
        self.status = status
        self.message = message
    }

    func encodedLine() -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.withoutEscapingSlashes, .sortedKeys]
        var data = (try? encoder.encode(self)) ?? Data(#"{"version":1,"type":"ack","status":"error","message":"Internal error"}"#.utf8)
        data.append(0x0A)
        return data
    }
}

enum ValidationError: Error, Equatable {
    case malformedJSON
    case unsupportedVersion
    case unsupportedType
    case invalidMode
    case invalidAddress
    case nonLocalAddress
    case invalidPort
    case invalidPreset

    var message: String {
        switch self {
        case .malformedJSON: return "Malformed request"
        case .unsupportedVersion: return "Unsupported protocol version"
        case .unsupportedType: return "Unsupported request type"
        case .invalidMode: return "Invalid mode (expected dex or mirror)"
        case .invalidAddress: return "Invalid IP address"
        case .nonLocalAddress: return "IP address is not on the local network"
        case .invalidPort: return "Invalid port (expected 1024-65535)"
        case .invalidPreset: return "Invalid preset (expected smooth, retina or flex)"
        }
    }
}

enum BridgeProtocol {
    static let version = 1
    static let serviceType = "_dexbridge._tcp"
    static let port: UInt16 = 49152
    static let maxFrameBytes = 4096
    static let defaultDeviceName = "Samsung phone"

    static func parse(line: Data) -> Result<ConnectRequest, ValidationError> {
        guard let payload = try? JSONDecoder().decode(ConnectRequestPayload.self, from: line) else {
            return .failure(.malformedJSON)
        }
        guard payload.version == version else { return .failure(.unsupportedVersion) }
        guard payload.type == "connect" else { return .failure(.unsupportedType) }
        guard let mode = BridgeMode(rawValue: payload.mode) else { return .failure(.invalidMode) }
        guard (1024...65535).contains(payload.port) else { return .failure(.invalidPort) }

        let host: String
        let isIPv6: Bool
        if let v4 = IPv4Address(payload.ip), !payload.ip.contains("%") {
            guard AddressPolicy.isLocal(v4) else { return .failure(.nonLocalAddress) }
            host = "\(v4)"
            isIPv6 = false
        } else if let v6 = IPv6Address(payload.ip), !payload.ip.contains("%") {
            guard AddressPolicy.isLocal(v6) else { return .failure(.nonLocalAddress) }
            host = "\(v6)"
            isIPv6 = true
        } else {
            return .failure(.invalidAddress)
        }

        var preset: DisplayPreset?
        if let raw = payload.preset {
            guard let parsed = DisplayPreset(rawValue: raw) else { return .failure(.invalidPreset) }
            preset = parsed
        }

        let device = DeviceEndpoint(
            host: host,
            port: payload.port,
            name: sanitizeDeviceName(payload.deviceName),
            isIPv6: isIPv6
        )
        return .success(ConnectRequest(mode: mode, device: device, preset: preset))
    }

    /// Device names end up in UI and window titles: keep printable characters only and cap the length.
    static func sanitizeDeviceName(_ raw: String?) -> String {
        guard let raw else { return defaultDeviceName }
        let allowed = CharacterSet.alphanumerics.union(.punctuationCharacters).union(.symbols).union(.init(charactersIn: " "))
        let scalars = raw.unicodeScalars.filter { allowed.contains($0) }
        let cleaned = String(String.UnicodeScalarView(scalars))
            .trimmingCharacters(in: .whitespaces)
            .prefix(48)
        return cleaned.isEmpty ? defaultDeviceName : String(cleaned)
    }
}

/// Keeps every endpoint DexBridge talks to on the local link / private ranges.
enum AddressPolicy {
    static func isLocal(_ address: IPv4Address) -> Bool {
        let b = [UInt8](address.rawValue)
        guard b.count == 4 else { return false }
        switch (b[0], b[1]) {
        case (10, _): return true
        case (172, 16...31): return true
        case (192, 168): return true
        case (169, 254): return true
        case (127, _): return true
        default: return false
        }
    }

    static func isLocal(_ address: IPv6Address) -> Bool {
        let b = [UInt8](address.rawValue)
        guard b.count == 16 else { return false }
        if address == IPv6Address.loopback { return true }
        if b[0] == 0xFE && (b[1] & 0xC0) == 0x80 { return true }  // fe80::/10 link-local
        if (b[0] & 0xFE) == 0xFC { return true }                   // fc00::/7 unique local
        if b[0..<10].allSatisfy({ $0 == 0 }) && b[10] == 0xFF && b[11] == 0xFF,
           let mapped = IPv4Address(Data(b[12..<16])) {
            return isLocal(mapped)
        }
        return false
    }

    static func isLocal(_ host: NWEndpoint.Host) -> Bool {
        switch host {
        case .ipv4(let v4): return isLocal(v4)
        case .ipv6(let v6): return isLocal(v6)
        case .name: return false
        @unknown default: return false
        }
    }
}
