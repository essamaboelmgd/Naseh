import AVFoundation
import Flutter
import PhotosUI
import Speech
import UIKit
import UniformTypeIdentifiers
import Vision

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private let capture = NativeCapture()
  private let exportSaver = NativeExportSaver()

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "NativeCapture")!
    FlutterMethodChannel(name: "app.naseh/settings", binaryMessenger: registrar.messenger())
      .setMethodCallHandler(exportSaver.handle)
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

private final class NativeCapture: NSObject, FlutterStreamHandler, PHPickerViewControllerDelegate,
  UIImagePickerControllerDelegate, UINavigationControllerDelegate, UIDocumentPickerDelegate {
  private var pending: FlutterResult?
  private var events: FlutterEventSink?
  private var shared: [String] = []
  private let audio = AVAudioEngine()
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var task: SFSpeechRecognitionTask?
  private var timer: Timer?
  private var recordingAlert: UIAlertController?
  private var latestText: String?
  private var hasTap = false

  override init() {
    super.init()
    NotificationCenter.default.addObserver(self, selector: #selector(stopForBackground),
      name: UIApplication.didEnterBackgroundNotification, object: nil)
  }

  @objc private func stopForBackground() {
    if request != nil { finish(nil) }
  }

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
    guard call.method == "transcribeVoice" || call.method == "recognizeReceipt" || call.method == "pickStatement" else {
      result(FlutterMethodNotImplemented)
      return
    }
    guard pending == nil else { result(error("busy")); return }
    guard let presenter = presenter() else { result(error("unavailable")); return }
    pending = result
    if call.method == "pickStatement" {
      var types: [UTType] = [.pdf, .commaSeparatedText]
      if let xlsx = UTType(filenameExtension: "xlsx") { types.append(xlsx) }
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: false)
      picker.delegate = self
      presenter.present(picker, animated: true)
    } else if call.method == "recognizeReceipt" {
      chooseReceiptSource(from: presenter)
    } else {
      let locale = (call.arguments as? [String: Any])?["locale"] as? String ?? "ar-EG"
      let consent = UIAlertController(title: "التسجيل الصوتي", message: "ابدأ التسجيل الصوتي على جهازك؟\nStart on-device voice transcription?", preferredStyle: .alert)
      consent.addAction(UIAlertAction(title: "Cancel / إلغاء", style: .cancel) { _ in self.finish(nil) })
      consent.addAction(UIAlertAction(title: "Start / ابدأ", style: .default) { _ in self.authorize(locale) })
      presenter.present(consent, animated: true)
    }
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

  private func chooseReceiptSource(from presenter: UIViewController) {
    let choice = UIAlertController(title: "صورة الإيصال / Receipt image", message: nil, preferredStyle: .alert)
    if UIImagePickerController.isSourceTypeAvailable(.camera) {
      choice.addAction(UIAlertAction(title: "التقط صورة / Take photo", style: .default) { _ in
        self.authorizeReceiptCamera(from: presenter)
      })
    }
    choice.addAction(UIAlertAction(title: "اختر صورة / Choose image", style: .default) { _ in
      self.presentReceiptPicker(from: presenter)
    })
    choice.addAction(UIAlertAction(title: "إلغاء / Cancel", style: .cancel) { _ in self.finish(nil) })
    presenter.present(choice, animated: true)
  }

  private func presentReceiptPicker(from presenter: UIViewController) {
    var configuration = PHPickerConfiguration()
    configuration.filter = .images
    configuration.selectionLimit = 1
    let picker = PHPickerViewController(configuration: configuration)
    picker.delegate = self
    picker.isModalInPresentation = true
    presenter.present(picker, animated: true)
  }

  private func authorizeReceiptCamera(from presenter: UIViewController) {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      presentReceiptCamera(from: presenter)
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { allowed in
        DispatchQueue.main.async {
          if allowed { self.presentReceiptCamera(from: presenter) }
          else { self.finish(self.error("permission_denied")) }
        }
      }
    case .denied, .restricted:
      finish(error("permission_denied"))
    @unknown default:
      finish(error("unavailable"))
    }
  }

  private func presentReceiptCamera(from presenter: UIViewController) {
    guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
      finish(error("unavailable"))
      return
    }
    let camera = UIImagePickerController()
    camera.sourceType = .camera
    camera.cameraCaptureMode = .photo
    camera.allowsEditing = false
    camera.delegate = self
    camera.modalPresentationStyle = .fullScreen
    presenter.present(camera, animated: true)
  }

  private func presenter() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }
    var controller = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
    while let presented = controller?.presentedViewController { controller = presented }
    return controller
  }

  private func authorize(_ locale: String) {
    SFSpeechRecognizer.requestAuthorization { authorization in
      DispatchQueue.main.async {
        guard authorization == .authorized else { self.finish(self.error("permission_denied")); return }
        AVAudioSession.sharedInstance().requestRecordPermission { allowed in
          DispatchQueue.main.async {
            guard allowed else { self.finish(self.error("permission_denied")); return }
            self.record(locale)
          }
        }
      }
    }
  }

  private func record(_ locale: String) {
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)),
          recognizer.isAvailable, recognizer.supportsOnDeviceRecognition,
          let presenter = presenter() else { finish(error("unavailable")); return }
    guard pending != nil else { return }
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.record, mode: .measurement)
      try session.setActive(true)
      let request = SFSpeechAudioBufferRecognitionRequest()
      request.requiresOnDeviceRecognition = true
      request.shouldReportPartialResults = true
      self.request = request
      let input = audio.inputNode
      let format = input.outputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0 else { finish(error("unavailable")); return }
      input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in request.append(buffer) }
      hasTap = true
      audio.prepare()
      try audio.start()
      let alert = UIAlertController(title: "جاري التسجيل / Listening", message: nil, preferredStyle: .alert)
      alert.addAction(UIAlertAction(title: "Done / تم", style: .default) { _ in self.stopRecording() })
      alert.addAction(UIAlertAction(title: "Cancel / إلغاء", style: .cancel) { _ in self.finish(nil) })
      recordingAlert = alert
      presenter.present(alert, animated: true)
      task = recognizer.recognitionTask(with: request) { result, failure in
        DispatchQueue.main.async {
          guard self.request === request else { return }
          if let result = result { self.latestText = result.bestTranscription.formattedString }
          if result?.isFinal == true { self.finish(self.latestText) }
          else if failure != nil { self.finish((self.latestText as Any?) ?? self.error("capture_failed")) }
        }
      }
      timer = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { _ in self.stopRecording() }
    } catch { finish(self.error("capture_failed")) }
  }

  private func stopRecording() {
    audio.stop()
    if hasTap { audio.inputNode.removeTap(onBus: 0); hasTap = false }
    request?.endAudio()
    timer?.invalidate()
    timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: false) { _ in self.finish(self.latestText) }
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true) {
      guard let provider = results.first?.itemProvider else { self.finish(nil); return }
      self.loadReceiptImage(from: provider)
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    picker.dismiss(animated: true) { self.finish(nil) }
  }

  func imagePickerController(_ picker: UIImagePickerController,
                             didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    let image = info[.originalImage] as? UIImage
    picker.dismiss(animated: true) {
      guard let image = image else { self.finish(self.error("capture_failed")); return }
      self.recognizeReceiptImage(image)
    }
  }

  private func loadReceiptImage(from provider: NSItemProvider) {
    provider.loadObject(ofClass: UIImage.self) { object, _ in
      guard let image = object as? UIImage else {
        DispatchQueue.main.async { self.finish(self.error("capture_failed")) }; return
      }
      self.recognizeReceiptImage(image)
    }
  }

  private func recognizeReceiptImage(_ image: UIImage) {
    // Both sources supply an in-memory image; no copy is saved to Photos or disk.
    DispatchQueue.global(qos: .userInitiated).async {
      guard let cgImage = image.cgImage else {
        DispatchQueue.main.async { self.finish(self.error("capture_failed")) }; return
      }
      guard cgImage.width > 0, cgImage.height > 0, cgImage.width <= 24000000 / cgImage.height else {
        DispatchQueue.main.async { self.finish(self.error("capture_failed")) }; return
      }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.recognitionLanguages = ["en-US"]
      if let languages = try? request.supportedRecognitionLanguages(), languages.contains("ar-SA") {
        request.recognitionLanguages = ["ar-SA", "en-US"]
      }
      let orientations: [UIImage.Orientation: CGImagePropertyOrientation] = [
        .up: .up, .down: .down, .left: .left, .right: .right,
        .upMirrored: .upMirrored, .downMirrored: .downMirrored,
        .leftMirrored: .leftMirrored, .rightMirrored: .rightMirrored
      ]
      do {
        try VNImageRequestHandler(cgImage: cgImage, orientation: orientations[image.imageOrientation] ?? .up).perform([request])
        let text = request.results?.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
        DispatchQueue.main.async { self.finish(text) }
      } catch { DispatchQueue.main.async { self.finish(self.error("capture_failed")) } }
    }
  }

  private func error(_ code: String) -> FlutterError { FlutterError(code: code, message: nil, details: nil) }

  private func finish(_ value: Any?) {
    let result = pending
    pending = nil
    timer?.invalidate()
    timer = nil
    if request != nil {
      audio.stop()
      if hasTap { audio.inputNode.removeTap(onBus: 0); hasTap = false }
      request = nil
      task?.cancel()
      task = nil
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
    recordingAlert?.dismiss(animated: true)
    recordingAlert = nil
    latestText = nil
    result?(value)
  }
}
