import Foundation
import UIKit
import CoreText

// usage: textkit-scan <font.ttf> <fontSize> <input.txt (UTF-8, one string per line)> [-v]
// For every line, takes each maximal run of characters the font itself covers (so no
// fallback font is involved; ZWJ/ZWNJ also split), lays the run out with TextKit 1
// (what React Native draws with) and with a plain CTLine (ground truth), and reports
// runs whose glyph positions disagree.
let a = CommandLine.arguments
let url = URL(fileURLWithPath: a[1])
CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
let descs = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as! [CTFontDescriptor]
let psName = CTFontDescriptorCopyAttribute(descs[0], kCTFontNameAttribute) as! String
let font = UIFont(name: psName, size: CGFloat(Double(a[2])!))!
let ctFont = font as CTFont
let verbose = a.count > 4 && a[4] == "-v"
let text = try! String(contentsOfFile: a[3], encoding: .utf8)

var coverCache: [UInt32: Bool] = [:]
func covered(_ sc: Unicode.Scalar) -> Bool {
  if sc.value == 0x200C || sc.value == 0x200D { return false }
  if let c = coverCache[sc.value] { return c }
  var ch = Array(String(sc).utf16); var g = [CGGlyph](repeating: 0, count: ch.count)
  let ok = CTFontGetGlyphsForCharacters(ctFont, &ch, &g, ch.count) && g[0] != 0
  coverCache[sc.value] = ok; return ok
}
func isBroken(_ s: String, dump: Bool) -> Bool {
  let attr = NSAttributedString(string: s, attributes: [.font: font])
  let line = CTLineCreateWithAttributedString(attr)
  var truth: [(Int, CGFloat)] = []
  for run in (CTLineGetGlyphRuns(line) as! [CTRun]) {
    let n = CTRunGetGlyphCount(run)
    var glyphs = [CGGlyph](repeating: 0, count: n); var pos = [CGPoint](repeating: .zero, count: n)
    CTRunGetGlyphs(run, CFRange(location: 0, length: 0), &glyphs); CTRunGetPositions(run, CFRange(location: 0, length: 0), &pos)
    for i in 0..<n where glyphs[i] != 0 && glyphs[i] != 0xFFFF { truth.append((Int(glyphs[i]), pos[i].x)) }
  }
  let container = NSTextContainer(size: CGSize(width: 1_000_000, height: 100_000))
  container.lineFragmentPadding = 0
  let lm = NSLayoutManager(); lm.usesFontLeading = false; lm.addTextContainer(container)
  let storage = NSTextStorage(); storage.addLayoutManager(lm)
  storage.replaceCharacters(in: NSRange(location: 0, length: 0), with: attr)
  let gr = lm.glyphRange(for: container)
  var tk: [(Int, CGFloat)] = []
  for g in gr.location..<(gr.location + gr.length) {
    let glyph = lm.cgGlyph(at: g)
    if glyph == 0 || glyph == 0xFFFF || lm.notShownAttribute(forGlyphAt: g) { continue }
    tk.append((Int(glyph), lm.location(forGlyphAt: g).x))
  }
  var bad = truth.count != tk.count
  if !bad {
    var used = [Bool](repeating: false, count: tk.count)
    outer: for t in truth {
      for (j, k) in tk.enumerated() where !used[j] && k.0 == t.0 && abs(k.1 - t.1) <= 1.0 { used[j] = true; continue outer }
      bad = true; break
    }
  }
  if bad && dump {
    print("   truth:", truth.sorted { $0.1 < $1.1 }.map { "\($0.0)@\(Int($0.1.rounded()))" }.joined(separator: " "))
    print("   tk1  :", tk.sorted { $0.1 < $1.1 }.map { "\($0.0)@\(Int($0.1.rounded()))" }.joined(separator: " "))
  }
  return bad
}
var seen: [String: Bool] = [:]
var lines = 0, badLines = 0, badSegs = 0
for raw in text.split(separator: "\n", omittingEmptySubsequences: true) {
  lines += 1
  var lineBad = false
  var cur = String.UnicodeScalarView()
  func flush() {
    let seg = String(cur).trimmingCharacters(in: .whitespaces); cur = String.UnicodeScalarView()
    if seg.unicodeScalars.count < 2 { return }
    if let b = seen[seg] { if b { lineBad = true }; return }
    let b = isBroken(seg, dump: verbose); seen[seg] = b
    if b { lineBad = true; badSegs += 1; print("BROKEN\t\(seg)\t" + seg.unicodeScalars.prefix(60).map { String(format: "%04X", $0.value) }.joined(separator: " ")) }
  }
  for sc in raw.unicodeScalars { if covered(sc) { cur.append(sc) } else { flush() } }
  flush()
  if lineBad { badLines += 1 }
}
print("SUMMARY font=\(psName) size=\(font.pointSize) lines=\(lines) linesWithBrokenRun=\(badLines) uniqueRuns=\(seen.count) brokenRuns=\(badSegs)")
