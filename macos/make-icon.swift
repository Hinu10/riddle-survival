// アプリのアイコン（1024px の PNG）を描く。使い方: swift make-icon.swift 出力.png
// 夜の神殿の色の角丸の板に、金色の菱形（ファビコンと同じ意匠）と、中に灯る松明の光。
import AppKit

let size = 1024.0
let output = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon.png"
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size), pixelsHigh: Int(size), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

// macOS のアイコンの余白に合わせ、824px の角丸の板を中央に置く。
let plate = NSRect(x: 100, y: 100, width: 824, height: 824)
let platePath = NSBezierPath(roundedRect: plate, xRadius: 185, yRadius: 185)
NSGradient(colors: [NSColor(red: 0.16, green: 0.24, blue: 0.30, alpha: 1), NSColor(red: 0.04, green: 0.07, blue: 0.10, alpha: 1)])!.draw(in: platePath, angle: -90)

platePath.addClip()
// 中央から漏れる松明の光。
NSGradient(colors: [NSColor(red: 1, green: 0.62, blue: 0.25, alpha: 0.55), NSColor(red: 1, green: 0.5, blue: 0.2, alpha: 0)])!
    .draw(fromCenter: NSPoint(x: 512, y: 470), radius: 0, toCenter: NSPoint(x: 512, y: 470), radius: 420, options: [])

func diamond(_ half: Double, _ cy: Double = 512) -> NSBezierPath {
    let path = NSBezierPath()
    path.move(to: NSPoint(x: 512, y: cy + half))
    path.line(to: NSPoint(x: 512 + half, y: cy))
    path.line(to: NSPoint(x: 512, y: cy - half))
    path.line(to: NSPoint(x: 512 - half, y: cy))
    path.close()
    return path
}
let outer = diamond(330)
NSGradient(colors: [NSColor(red: 0.95, green: 0.80, blue: 0.52, alpha: 1), NSColor(red: 0.70, green: 0.50, blue: 0.27, alpha: 1)])!.draw(in: outer, angle: -90)
let inner = diamond(190)
NSGradient(colors: [NSColor(red: 0.10, green: 0.15, blue: 0.20, alpha: 1), NSColor(red: 0.04, green: 0.06, blue: 0.08, alpha: 1)])!.draw(in: inner, angle: -90)

// 菱形の中の炎。
let flame = NSBezierPath()
flame.move(to: NSPoint(x: 512, y: 620))
flame.curve(to: NSPoint(x: 512, y: 440), controlPoint1: NSPoint(x: 585, y: 545), controlPoint2: NSPoint(x: 590, y: 440))
flame.curve(to: NSPoint(x: 512, y: 620), controlPoint1: NSPoint(x: 434, y: 440), controlPoint2: NSPoint(x: 440, y: 545))
NSGradient(colors: [NSColor(red: 1, green: 0.92, blue: 0.62, alpha: 1), NSColor(red: 1, green: 0.48, blue: 0.16, alpha: 1)])!.draw(in: flame, angle: -90)

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: output))
