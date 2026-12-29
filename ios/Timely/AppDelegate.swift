import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Raise URLCache limits so large profile avatars/covers (>1 MB) persist on disk
    // across app launches (iOS only caches responses up to ~5% of diskCapacity).
    let memoryCapacity = 50 * 1024 * 1024 // 50 MB
    let diskCapacity = 200 * 1024 * 1024  // 200 MB
    URLCache.shared = URLCache(
      memoryCapacity: memoryCapacity,
      diskCapacity: diskCapacity,
      diskPath: "timely_url_cache"
    )
    return true
  }
}
