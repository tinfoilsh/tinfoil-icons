// swift-tools-version: 5.10

import PackageDescription

let package = Package(
    name: "TinfoilIcons",
    platforms: [
        .iOS("18.0"),
        .macOS("15.0")
    ],
    products: [
        .library(
            name: "TinfoilIcons",
            targets: ["TinfoilIcons"]
        )
    ],
    targets: [
        .target(
            name: "TinfoilIcons",
            path: "swift/Sources/TinfoilIcons",
            resources: [.process("Resources")]
        ),
        .testTarget(
            name: "TinfoilIconsTests",
            dependencies: ["TinfoilIcons"],
            path: "swift/Tests/TinfoilIconsTests"
        )
    ]
)
