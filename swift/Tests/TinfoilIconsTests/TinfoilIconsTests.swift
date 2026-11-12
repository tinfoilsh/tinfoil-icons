import CoreGraphics
import Testing
@testable import TinfoilIcons

#if canImport(UIKit)
import UIKit
private typealias SymbolWeight = UIImage.SymbolWeight
private typealias SymbolScale = UIImage.SymbolScale
#else
import AppKit
private typealias SymbolWeight = NSFont.Weight
private typealias SymbolScale = NSImage.SymbolScale
#endif

private let pixelsPerPoint: CGFloat = 2
private let opaqueAlpha: UInt8 = 128
private let weights: [SymbolWeight] = [.ultraLight, .regular, .black]
private let scales: [SymbolScale] = [.small, .medium, .large]

/// The share of the point size a 20-unit artboard is drawn at, and the same
/// for `stop`, which keeps a smaller optical size.
private let artboardScale: CGFloat = 0.96
private let stopScale: CGFloat = 0.72
private let tolerance: CGFloat = 1

/// The bounds, in points, of what an icon draws as a symbol, or nil when it
/// is not a symbol or draws nothing.
private func inkBounds(
    of icon: TinfoilIcon,
    pointSize: CGFloat,
    weight: SymbolWeight = .regular,
    scale: SymbolScale = .medium
) -> CGRect? {
    #if canImport(UIKit)
    let configuration = UIImage.SymbolConfiguration(pointSize: pointSize, weight: weight, scale: scale)
    guard let image = UIImage(tinfoil: icon, with: configuration), image.isSymbolImage else { return nil }
    return inkBounds(in: image.size) { context in
        UIGraphicsPushContext(context)
        image.draw(at: .zero)
        UIGraphicsPopContext()
    }
    #else
    let configuration = NSImage.SymbolConfiguration(pointSize: pointSize, weight: weight, scale: scale)
    guard let image = Bundle.module.image(forResource: icon.rawValue)?.withSymbolConfiguration(configuration) else {
        return nil
    }
    return inkBounds(in: image.size) { context in
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
        image.draw(in: CGRect(origin: .zero, size: image.size))
        NSGraphicsContext.restoreGraphicsState()
    }
    #endif
}

private func inkBounds(in size: CGSize, draw: (CGContext) -> Void) -> CGRect? {
    let width = Int((size.width * pixelsPerPoint).rounded(.up))
    let height = Int((size.height * pixelsPerPoint).rounded(.up))
    guard width > 0, height > 0,
          let context = CGContext(
              data: nil,
              width: width,
              height: height,
              bitsPerComponent: 8,
              bytesPerRow: 0,
              space: CGColorSpaceCreateDeviceRGB(),
              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
          ),
          let data = context.data else { return nil }
    context.scaleBy(x: pixelsPerPoint, y: pixelsPerPoint)
    draw(context)

    let bytesPerRow = context.bytesPerRow
    let pixels = data.bindMemory(to: UInt8.self, capacity: bytesPerRow * height)
    var minX = width, minY = height, maxX = -1, maxY = -1
    for y in 0..<height {
        for x in 0..<width where pixels[y * bytesPerRow + x * 4 + 3] >= opaqueAlpha {
            minX = min(minX, x)
            maxX = max(maxX, x)
            minY = min(minY, y)
            maxY = max(maxY, y)
        }
    }
    guard maxX >= 0 else { return nil }
    return CGRect(
        x: CGFloat(minX) / pixelsPerPoint,
        y: CGFloat(minY) / pixelsPerPoint,
        width: CGFloat(maxX - minX + 1) / pixelsPerPoint,
        height: CGFloat(maxY - minY + 1) / pixelsPerPoint
    )
}

@Test func everyIconDrawsAtEveryScaleAndWeight() throws {
    for icon in TinfoilIcon.allCases {
        var widths: [CGFloat] = []
        for scale in scales {
            let drawn = try weights.map { weight in
                try #require(inkBounds(of: icon, pointSize: 32, weight: weight, scale: scale), "\(icon.rawValue)")
            }
            #expect(drawn.allSatisfy { $0.size == drawn[0].size }, "\(icon.rawValue) changes with its weight")
            widths.append(drawn[0].width)
        }
        #expect(widths[0] < widths[1] && widths[1] < widths[2], "\(icon.rawValue) does not grow with its scale")
    }
}

@Test(arguments: [50, 100] as [CGFloat])
func artworkFollowsThePointSize(pointSize: CGFloat) throws {
    let box = try #require(inkBounds(of: .boxCheck, pointSize: pointSize))
    #expect(abs(box.width - pointSize * artboardScale) <= tolerance)
    #expect(abs(box.height - pointSize * artboardScale) <= tolerance)

    let stop = try #require(inkBounds(of: .stop, pointSize: pointSize))
    #expect(abs(stop.width - pointSize * stopScale) <= tolerance)
    #expect(abs(stop.height - pointSize * stopScale) <= tolerance)
}
