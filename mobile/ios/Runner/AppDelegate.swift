import Flutter
import UIKit
import UniformTypeIdentifiers

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private let capture = NativeCapture()
  private let exportSaver = NativeExportSaver()

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "NativeCapture")!
    FlutterMethodChannel(name: "app.naseh/settings", binaryMessenger: registrar.messenger())
      .setMethodCallHandler(exportSaver.handle)
    FlutterMethodChannel(name: "app.naseh/links", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "open", let args = call.arguments as? [String: String],
          let raw = args["url"], let url = URL(string: raw),
          url.scheme == "https" || url.scheme == "http" else { result(false); return }
        UIApplication.shared.open(url, options: [:]) { opened in result(opened) }
      }
    FlutterMethodChannel(name: "app.naseh/telegram", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "open", let args = call.arguments as? [String: String],
          let raw = args["url"], let url = URL(string: raw), url.scheme == "https",
          url.host == "t.me", url.user == nil else { result(false); return }
        UIApplication.shared.open(url, options: [:]) { opened in result(opened) }
      }
    FlutterMethodChannel(name: "app.naseh/google-configuration", binaryMessenger: registrar.messenger())
      .setMethodCallHandler { call, result in
        guard call.method == "hasCallbackScheme", let scheme = call.arguments as? String else {
          result(FlutterMethodNotImplemented); return
        }
        let types = Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] ?? []
        result(types.contains { ($0["CFBundleURLSchemes"] as? [String])?.contains(scheme) == true })
      }
    let channel = FlutterMethodChannel(name: "app.naseh/capture", binaryMessenger: registrar.messenger())
    channel.setMethodCallHandler(capture.handle)
    FlutterEventChannel(name: "app.naseh/capture/shared", binaryMessenger: registrar.messenger())
      .setStreamHandler(capture)
  }

  func receiveCaptureURL(_ url: URL) -> Bool {
    capture.receive(url)
  }
}

private final class NativeExportSaver: NSObject, UIDocumentPickerDelegate {
  private var pending: FlutterResult?
  private var directory: URL?

  override init() {
    super.init()
    let temp = FileManager.default.temporaryDirectory
    let files = try? FileManager.default.contentsOfDirectory(at: temp, includingPropertiesForKeys: nil)
    for file in files ?? [] where file.lastPathComponent.hasPrefix("naseh-export-") {
      try? FileManager.default.removeItem(at: file)
    }
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "saveExport" else { result(FlutterMethodNotImplemented); return }
    guard pending == nil else { result(FlutterError(code: "busy", message: nil, details: nil)); return }
    guard let args = call.arguments as? [String: Any],
      let rawName = args["fileName"] as? String, !rawName.isEmpty,
      let bytes = args["bytes"] as? FlutterStandardTypedData,
      let root = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
        .flatMap({ $0.windows }).first(where: { $0.isKeyWindow })?.rootViewController else {
      result(FlutterError(code: "unavailable", message: nil, details: nil)); return
    }
    var presenter = root
    while let next = presenter.presentedViewController { presenter = next }
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent("naseh-export-" + UUID().uuidString)
    let name = (rawName as NSString).lastPathComponent
    guard name != ".", name != "..", !name.isEmpty else {
      result(FlutterError(code: "invalid_file", message: nil, details: nil)); return
    }
    do {
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      directory = folder
      let file = folder.appendingPathComponent(name)
      try bytes.data.write(to: file, options: [.atomic, .completeFileProtection])
      pending = result
      let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
      picker.delegate = self
      presenter.present(picker, animated: true)
    } catch {
      finish(false)
      result(FlutterError(code: "save_failed", message: nil, details: nil))
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(false) }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    finish(!urls.isEmpty)
  }

  private func finish(_ saved: Bool) {
    if let folder = directory { try? FileManager.default.removeItem(at: folder) }
    directory = nil
    let result = pending
    pending = nil
    result?(saved)
  }
}

private final class NativeCapture: NSObject, FlutterStreamHandler, UIDocumentPickerDelegate {
  private var pending: FlutterResult?
  private var events: FlutterEventSink?
  private var shared: [String] = []
  func receive(_ url: URL) -> Bool {
    guard url.scheme == "naseh", url.host == "capture" else { return false }
    let text = URLComponents(url: url, resolvingAgainstBaseURL: false)?
      .queryItems?.first(where: { $0.name == "text" })?.value
    if let text = text, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
       text.utf16.count <= 20000, shared.count < 10 {
      shared.append(text)
      events?(nil)
    }
    return true
  }

  func onListen(withArguments arguments: Any?, eventSink events: @escaping FlutterEventSink) -> FlutterError? {
    self.events = events
    if !shared.isEmpty { events(nil) }
    return nil
  }

  func onCancel(withArguments arguments: Any?) -> FlutterError? {
    events = nil
    return nil
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    if call.method == "takeSharedText" {
      result(shared.isEmpty ? nil : shared.removeFirst())
      return
    }
    guard call.method == "pickStatement" else {
      result(FlutterMethodNotImplemented)
      return
    }
    guard pending == nil else { result(error("busy")); return }
    guard let presenter = presenter() else { result(error("unavailable")); return }
    pending = result
    var types: [UTType] = [.pdf, .commaSeparatedText]
    if let xlsx = UTType(filenameExtension: "xlsx") { types.append(xlsx) }
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: false)
    picker.delegate = self
    presenter.present(picker, animated: true)
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    finish(nil)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard let url = urls.first else { finish(nil); return }
    let name = url.lastPathComponent
    let format = url.pathExtension.uppercased()
    guard name.count <= 255, !name.unicodeScalars.contains(where: CharacterSet.controlCharacters.contains),
          ["PDF", "XLSX", "CSV"].contains(format) else {
      finish(error("unsupported_file")); return
    }
    DispatchQueue.global(qos: .userInitiated).async {
      let scoped = url.startAccessingSecurityScopedResource()
      defer { if scoped { url.stopAccessingSecurityScopedResource() } }
      do {
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        var data = Data()
        let limit = 4 * 1024 * 1024
        while let chunk = try file.read(upToCount: 8192), !chunk.isEmpty {
          guard data.count + chunk.count <= limit else {
            DispatchQueue.main.async { self.finish(self.error("file_too_large")) }; return
          }
          data.append(chunk)
        }
        DispatchQueue.main.async {
          self.finish(["name": name, "format": format, "bytes": FlutterStandardTypedData(bytes: data)])
        }
      } catch {
        DispatchQueue.main.async { self.finish(self.error("capture_failed")) }
      }
    }
  }

  private func presenter() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }
    var controller = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
    while let presented = controller?.presentedViewController { controller = presented }
    return controller
  }

  private func error(_ code: String) -> FlutterError { FlutterError(code: code, message: nil, details: nil) }

  private func finish(_ value: Any?) {
    let result = pending
    pending = nil
    result?(value)
  }
}
