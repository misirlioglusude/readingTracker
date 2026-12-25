import SwiftUI
import WidgetKit

// Ana ekran ve kilit ekranı widget'ı: okunan kitap ve kaldığın sayfa.
// Bilgiyi uygulama yazar (App/BookWidgetPlugin.swift ← src/widget.js); alan adları src/lib/widget.js ile aynı olmalı.

struct BookInfo: Decodable {
    var empty: Bool
    var title: String
    var note: String
    var author: String?
    var page: String?
    var at: String?
    var part: Double?
    var url: String?
    var bg: String?
    var ink: String?
    var cover: String?

    static let group = "group.com.sayfadefteri.app"
    static let turkish = Locale.preferredLanguages.first?.hasPrefix("tr") ?? true

    /// Uygulama hiç açılmadıysa ya da kayıt okunamadıysa.
    static let blank = BookInfo(empty: true, title: turkish ? "Şu an ne okuyorsun?" : "What are you reading?", note: turkish ? "Kitap ekle" : "Add book")
    /// Widget seçme ekranındaki örnek.
    static let sample = BookInfo(empty: false, title: "Kürk Mantolu Madonna", note: turkish ? "72 sayfa kaldı" : "72 pages left", author: "Sabahattin Ali",
                                 page: "88", at: turkish ? "Kaldığın yer" : "You’re here", part: 0.55, bg: "#12263b", ink: "#fff1dc", cover: "#ff5a3c")

    static func load() -> BookInfo {
        guard let json = UserDefaults(suiteName: group)?.string(forKey: "book"),
              let info = try? JSONDecoder().decode(BookInfo.self, from: Data(json.utf8)) else { return blank }
        return info
    }

    var bgColor: Color { Color(hex: bg ?? "#1e7553") }
    var inkColor: Color { Color(hex: ink ?? "#fff6de") }
    var link: URL? { URL(string: url ?? "com.sayfadefteri.app://kitap") }
}

extension Color {
    init(hex: String) {
        let v = UInt32(hex.dropFirst(), radix: 16) ?? 0
        self.init(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255)
    }
    static let paper = Color(hex: "#fff9ec")
    static let inkOnPaper = Color(hex: "#3b1d10")
    static let ribbon = Color(hex: "#f97316")
}

struct BookEntry: TimelineEntry {
    let date: Date
    let info: BookInfo
}

/// Zamana bağlı bir şey yok: uygulama sayfa kaydedince yeniler.
struct BookProvider: TimelineProvider {
    func placeholder(in context: Context) -> BookEntry { BookEntry(date: .now, info: .sample) }
    func getSnapshot(in context: Context, completion: @escaping (BookEntry) -> Void) {
        let info = BookInfo.load()
        completion(BookEntry(date: .now, info: context.isPreview && info.empty ? .sample : info))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<BookEntry>) -> Void) {
        completion(Timeline(entries: [BookEntry(date: .now, info: .load())], policy: .never))
    }
}

struct Ribbon: Shape {
    func path(in r: CGRect) -> Path {
        Path { p in
            p.move(to: r.origin)
            p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
            p.addLine(to: CGPoint(x: r.midX, y: r.maxY - r.width * 0.45))
            p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
            p.closeSubpath()
        }
    }
}

/// Kitabın yan kenarı ve kalınan yerdeki ayraç (uygulamadaki sürüklenen kutunun küçüğü).
struct PageEdge: View {
    let part: Double
    var body: some View {
        GeometryReader { g in
            let x = 5 + (g.size.width - 10) * part
            ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: 3).fill(Color.paper)
                VStack(spacing: 2.5) { ForEach(0..<4, id: \.self) { _ in Color.inkOnPaper.opacity(0.18).frame(height: 0.7) } }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                Ribbon().fill(Color.ribbon).frame(width: 10, height: g.size.height + 9).offset(x: x - 5, y: -3)
            }
        }
        .frame(height: 17)
        .padding(.bottom, 6)
        .accessibilityHidden(true)
    }
}

struct SmallView: View {
    let info: BookInfo
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(info.title).font(.system(size: 14, weight: .heavy)).lineLimit(2).minimumScaleFactor(0.85)
            Spacer(minLength: 4)
            if info.empty {
                Text(info.note).font(.system(size: 13, weight: .bold)).padding(.horizontal, 12).padding(.vertical, 7)
                    .background(info.inkColor, in: Capsule()).foregroundStyle(info.bgColor)
            } else {
                Text(info.at ?? "").font(.system(size: 11, weight: .bold)).opacity(0.85).lineLimit(1)
                Text(info.page ?? "").font(.system(size: 42, weight: .black)).lineLimit(1).minimumScaleFactor(0.5).padding(.vertical, -4)
                if let part = info.part, part >= 0 { PageEdge(part: part).padding(.top, 8) }
            }
        }
        .foregroundStyle(info.inkColor)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

/// Açık kitap: solda ad ve yazar, sağda kaldığın sayfa, ortada ayraç.
struct MediumView: View {
    let info: BookInfo
    var body: some View {
        ZStack(alignment: .top) {
            RoundedRectangle(cornerRadius: 9).fill(Color(hex: "#3b1d10").opacity(0.9))
            HStack(spacing: 0) {
                VStack(spacing: 6) {
                    Text(info.title).font(.system(size: 16, weight: .heavy)).lineLimit(3).minimumScaleFactor(0.7).multilineTextAlignment(.center)
                    if let author = info.author, !author.isEmpty {
                        Text(author).font(.system(size: 11, weight: .medium)).opacity(0.75).lineLimit(1)
                    }
                }
                .padding(.leading, 10).padding(.trailing, 14)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                VStack(alignment: .leading, spacing: 2) {
                    if info.empty {
                        Text(info.note).font(.system(size: 15, weight: .heavy))
                    } else {
                        Text(info.at ?? "").font(.system(size: 11, weight: .bold)).lineLimit(1)
                        Text(info.page ?? "").font(.system(size: 44, weight: .black)).lineLimit(1).minimumScaleFactor(0.5).padding(.vertical, -4)
                        Text(info.note).font(.system(size: 11, weight: .medium)).opacity(0.75).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                .padding(.leading, 18).padding(.trailing, 8)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
            .background {
                HStack(spacing: 0) {
                    LinearGradient(stops: [.init(color: .clear, location: 0.8), .init(color: .black.opacity(0.13), location: 1)], startPoint: .leading, endPoint: .trailing)
                    LinearGradient(stops: [.init(color: .black.opacity(0.10), location: 0), .init(color: .clear, location: 0.2)], startPoint: .leading, endPoint: .trailing)
                }
                .background(Color.paper)
                .clipShape(RoundedRectangle(cornerRadius: 5))
            }
            .padding(5)
            Ribbon().fill(Color.ribbon).frame(width: 13).padding(.bottom, -7)
        }
        .foregroundStyle(Color.inkOnPaper)
        .padding(.bottom, 5)
    }
}

/// Kilit ekranı: renkleri sistem verir.
struct LockRectangle: View {
    let info: BookInfo
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(info.title).font(.headline).lineLimit(info.empty ? 2 : 1)
            if info.empty { Text(info.note).font(.caption) } else {
                Text("\(info.at ?? ""): \(info.page ?? "")").font(.subheadline).lineLimit(1).minimumScaleFactor(0.8)
                if let part = info.part, part >= 0 { ProgressView(value: part) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct LockCircle: View {
    let info: BookInfo
    var body: some View {
        if let page = info.page {
            Gauge(value: max(0, info.part ?? 0)) { Image(systemName: "bookmark.fill") } currentValueLabel: { Text(page).minimumScaleFactor(0.5) }
                .gaugeStyle(.accessoryCircular)
                .accessibilityLabel("\(info.title), \(info.at ?? "") \(page)")
        } else {
            ZStack { AccessoryWidgetBackground(); Image(systemName: "book.fill") }.accessibilityLabel(info.title)
        }
    }
}

struct BookWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let info: BookInfo

    var body: some View {
        Group {
            switch family {
            case .accessoryRectangular: LockRectangle(info: info)
            case .accessoryCircular: LockCircle(info: info)
            case .systemMedium: MediumView(info: info)
            default: SmallView(info: info)
            }
        }
        .widgetURL(info.link)
        .modifier(Background(color: info.bgColor, lock: family == .accessoryRectangular || family == .accessoryCircular))
    }
}

/// iOS 17 zemini ve kenar payını kendisi ister; 16'da elle verilir.
struct Background: ViewModifier {
    let color: Color
    let lock: Bool
    func body(content: Content) -> some View {
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { if !lock { color } }
        } else if lock {
            content
        } else {
            content.padding(16).background(color)
        }
    }
}

@main
struct BookWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BookWidget", provider: BookProvider()) { BookWidgetView(info: $0.info) }
            .configurationDisplayName(BookInfo.turkish ? "Kaldığın sayfa" : "Your page")
            .description(BookInfo.turkish ? "Okuduğun kitap ve kaldığın sayfa." : "The book you’re reading and the page you’re on.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular])
    }
}
