import Foundation
import UIKit
import CoreText
import ImageIO
import UniformTypeIdentifiers

// usage: textkit-render <font.ttf> <fontSize> <lineHeight> <out.png> <hex cps>
let a = CommandLine.arguments
let url = URL(fileURLWithPath: a[1])
var err: Unmanaged<CFError>?
CTFontManagerRegisterFontsForURL(url as CFURL, .process, &err)
let descs = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as! [CTFontDescriptor]
let psName = CTFontDescriptorCopyAttribute(descs[0], kCTFontNameAttribute) as! String
let fontSize = CGFloat(Double(a[2])!)
let lineHeight = CGFloat(Double(a[3])!)
let font = UIFont(name: psName, size: fontSize)!
print("font:", font.fontName, "font.lineHeight:", font.lineHeight, "asc:", font.ascender, "desc:", font.descender, "leading:", font.leading)
var s = ""
for h in a[5].split(separator: " ") { s.unicodeScalars.append(Unicode.Scalar(UInt32(h, radix: 16)!)!) }

func para() -> NSParagraphStyle {
  let p = NSMutableParagraphStyle()
  p.alignment = .center
  p.minimumLineHeight = lineHeight
  p.maximumLineHeight = lineHeight
  return p
}
let color = UIColor.black
let baseOffset = max(0, (lineHeight - font.lineHeight) / 2.0)
let variants: [(String, [NSAttributedString.Key: Any])] = [
  ("1 font only", [.font: font, .foregroundColor: color]),
  ("2 font+paragraph(lineHeight)", [.font: font, .foregroundColor: color, .paragraphStyle: para()]),
  ("3 font+paragraph+baselineOffset \(baseOffset) (what RN sets)", [.font: font, .foregroundColor: color, .paragraphStyle: para(), .baselineOffset: baseOffset]),
  ("4 font+baselineOffset only", [.font: font, .foregroundColor: color, .baselineOffset: baseOffset]),
  ("5 font+baselineOffset 0", [.font: font, .foregroundColor: color, .baselineOffset: 0]),
  ("6 font+kern 0.4", [.font: font, .foregroundColor: color, .kern: 0.4]),
  ("7 font+paragraph+baselineOffset 3", [.font: font, .foregroundColor: color, .paragraphStyle: para(), .baselineOffset: 3.0]),
]
let scale: CGFloat = 3
let W: CGFloat = 420, rowH: CGFloat = max(lineHeight, font.lineHeight) + 26
let H = rowH * CGFloat(variants.count) + 10
let ctx = CGContext(data: nil, width: Int(W * scale), height: Int(H * scale), bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.setFillColor(UIColor.white.cgColor); ctx.fill(CGRect(x: 0, y: 0, width: W * scale, height: H * scale))
// flip to UIKit coordinates
ctx.translateBy(x: 0, y: H * scale); ctx.scaleBy(x: scale, y: -scale)
UIGraphicsPushContext(ctx)
let labelFont = UIFont.systemFont(ofSize: 9)
for (i, v) in variants.enumerated() {
  let y = CGFloat(i) * rowH + 5
  (v.0 as NSString).draw(at: CGPoint(x: 4, y: y), withAttributes: [.font: labelFont, .foregroundColor: UIColor.gray])
  let container = NSTextContainer(size: CGSize(width: W - 20, height: 1000))
  container.lineFragmentPadding = 0
  let lm = NSLayoutManager()
  lm.usesFontLeading = false
  lm.addTextContainer(container)
  let storage = NSTextStorage()
  storage.addLayoutManager(lm)
  storage.replaceCharacters(in: NSRange(location: 0, length: 0), with: NSAttributedString(string: s, attributes: v.1))
  let gr = lm.glyphRange(for: container)
  var desc: [String] = []
  for g in gr.location..<(gr.location + gr.length) {
    let glyph = lm.cgGlyph(at: g)
    let ci = lm.characterIndexForGlyph(at: g)
    let loc = lm.location(forGlyphAt: g)
    desc.append("g\(glyph)@c\(ci)(\(Int(loc.x.rounded())),\(Int(loc.y.rounded())))")
  }
  print("VARIANT", v.0, "numGlyphs:", gr.length, desc.joined(separator: " "))
  ctx.setFillColor(UIColor(red: 1, green: 0.95, blue: 0.85, alpha: 1).cgColor)
  let used = lm.usedRect(for: container)
  ctx.fill(CGRect(x: 10, y: y + 12, width: W - 20, height: used.height))
  lm.drawBackground(forGlyphRange: gr, at: CGPoint(x: 10, y: y + 12))
  lm.drawGlyphs(forGlyphRange: gr, at: CGPoint(x: 10, y: y + 12))
}
UIGraphicsPopContext()
let img = ctx.makeImage()!
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[4]) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, img, nil); CGImageDestinationFinalize(dest)
