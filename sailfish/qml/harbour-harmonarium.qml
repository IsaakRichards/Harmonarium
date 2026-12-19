import QtQuick 2.0
import Sailfish.Silica 1.0
import Sailfish.WebEngine 1.0
import Qt5Mozilla 1.0

// The whole interface is Harmonarium's web app, served by the built-in local server
// (see src/localserver.cpp).
//
// The page is drawn with QmlMozView (QtMozEmbed) rather than Sailfish.WebView: the Commodore
// Callback 8020's Sailfish OS ships the Gecko engine and Qt5Mozilla but leaves out the
// Sailfish.WebView module, so QmlMozView is what works there (and it works on stock Sailfish OS
// too, where Sailfish.WebView is itself built on it).
//
// Built keypad-first for phones like the Callback: arrows and Enter reach the page directly,
// while keys a web page can't see (Back, Select, Menu, soft keys) are passed in through
// window.harmonariumKey(), handled by src/dpad.js.
ApplicationWindow {
    id: app

    initialPage: Component {
        Page {
            id: page
            allowedOrientations: Orientation.All

            QmlMozView {
                id: web
                anchors.fill: parent
                url: harmonariumUrl
                active: true
                focus: true
                Component.onCompleted: forceActiveFocus()

                function sendKey(name) {
                    web.runJavaScript("if (window.harmonariumKey) window.harmonariumKey('" + name + "'); return true")
                }

                Keys.priority: Keys.BeforeItem
                Keys.onPressed: {
                    var name = ""
                    switch (event.key) {
                    case Qt.Key_Back:
                    case Qt.Key_Context2:     // right soft key
                        name = "back"; break
                    case Qt.Key_Select:
                        name = "ok"; break
                    case Qt.Key_Menu:
                    case Qt.Key_Context1:     // left soft key
                        name = "menu"; break
                    }
                    if (name !== "") {
                        event.accepted = true
                        sendKey(name)
                    }
                }
            }
        }
    }

    cover: Qt.resolvedUrl("cover/CoverPage.qml")
    allowedOrientations: defaultAllowedOrientations
}
