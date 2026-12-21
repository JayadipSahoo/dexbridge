// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "DexBridgeMac",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(
            name: "DexBridgeMac",
            path: "Sources/DexBridgeMac"
        )
    ]
)
