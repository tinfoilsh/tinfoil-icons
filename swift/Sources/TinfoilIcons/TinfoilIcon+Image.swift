import SwiftUI

public extension Image {
    /// A Tinfoil icon. Like an SF Symbol, it takes the foreground style and
    /// follows the size of the font.
    init(tinfoil icon: TinfoilIcon) {
        self.init(icon.rawValue, bundle: .module)
    }
}

public extension Label where Title == Text, Icon == Image {
    init(_ titleKey: LocalizedStringKey, tinfoil icon: TinfoilIcon) {
        self.init {
            Text(titleKey)
        } icon: {
            Image(tinfoil: icon)
        }
    }

    init<S: StringProtocol>(_ title: S, tinfoil icon: TinfoilIcon) {
        self.init {
            Text(title)
        } icon: {
            Image(tinfoil: icon)
        }
    }
}

#if canImport(UIKit)
import UIKit

public extension UIImage {
    /// A Tinfoil icon as a symbol image, which takes a symbol configuration
    /// like an SF Symbol.
    convenience init?(tinfoil icon: TinfoilIcon, with configuration: UIImage.Configuration? = nil) {
        self.init(named: icon.rawValue, in: .module, with: configuration)
    }
}
#endif
