// Does a picture have words painted on it? Uses Apple's on-device Vision text recognition (nothing is sent anywhere).
// Usage: swift tools/has_text.swift picture.webp ...   Prints "TEXT <file> <words>" or "CLEAN <file>" per picture.
// Exit code: 0 if every picture is clean, 1 if any has text. Used by tools/story_pictures.py --local to retry.
import Foundation
import Vision
import ImageIO

var anyText = false
for path in CommandLine.arguments.dropFirst() {
    let url = URL(fileURLWithPath: path)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        print("UNREADABLE \(path)")
        anyText = true
        continue
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    // Count real words (2+ letters, fairly confident); a stray squiggle on a wall is not "text".
    let words = (request.results ?? []).compactMap { $0.topCandidates(1).first }
        .filter { $0.confidence > 0.3 }
        .flatMap { $0.string.split(separator: " ") }
        .filter { $0.filter(\.isLetter).count >= 2 }
    // Two short words, or one word of 3+ letters ("banana" on a cloth), is painted text.
    if words.count >= 2 || words.contains(where: { $0.filter(\.isLetter).count >= 3 }) {
        anyText = true
        print("TEXT \(path) \(words.prefix(8).joined(separator: " "))")
    } else {
        print("CLEAN \(path)")
    }
}
exit(anyText ? 1 : 0)
