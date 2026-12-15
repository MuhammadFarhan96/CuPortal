# MAD lab mapping

| Lab | Concept demonstrated | Implementation |
| --- | --- | --- |
| 01 | Variables, data types, objects, loops and functions | `utils/academic.mjs` date ranges and score calculations, `scripts/seed.mjs` fixture loops |
| 02 | Arrow functions, classes, constructors and object-oriented programming | `models/portal.mjs` uses arrow validators and the `AcademicPolicy` constructor and `gradeFor` method. `components/AppErrorBoundary.js` uses a class constructor, class state and recovery lifecycle. |
| 03 | Arrays, map, filter, reduce, sort, props and state | `screens/common/Dashboard.js` aggregates live records and renders reusable props-driven cards |
| 04 | React Native, Expo, entry point and device workflow | `index.js`, `App.js`, `app.json` and [SETUP.md](SETUP.md). Physical-device verification is tracked in test evidence. |
| 05 | View, Text, Button, TextInput and Alert | `components/ui.js` primitives and confirmation dialog. About in `screens/common/Tools.js` uses the native `Button`. |
| 06 | TouchableOpacity, TouchableHighlight, TouchableWithoutFeedback, useState, StyleSheet and ScrollView | Shared buttons and Page in `components/ui.js`, navigation tiles and keyboard dismissal in `screens/auth/Access.js` |
| 07 | useEffect, FlatList, Image, Pressable and Modal | `screens/common/Inbox.js`, Directory in `screens/common/Dashboard.js`, `components/Brand.js`, `components/ui.js` and `components/Workbench.js` |
| 08 | Stack navigation, headers and data passing | Native stack in `navigation/AppNavigation.js`, role params from Welcome and course params from MyClasses |
| 10 | Tabs, drawer, nested navigators, route params and header buttons | Stack → Drawer → Tabs in `navigation/AppNavigation.js`, contextual screen params and header profile button |
| 11 | Light, dark and custom appearance | `theme/tokens.js`, `context/ThemeContext.js`, Settings in `screens/common/Tools.js` |
| 12 | AsyncStorage and SecureStore | Appearance persistence in `context/ThemeContext.js`, Auth persistence in `services/firebase.js`, selected portal in `context/AuthContext.js` |
| 13 | Fetch, JSON, async/await and Context API | `services/campus.js` uses authenticated Fetch and JSON for campus refresh. `context/AuthContext.js` and `context/ThemeContext.js` supply session and appearance data. |
| 14 | Firebase Auth, CRUD, Realtime Database, Firestore and pull-to-refresh | Auth in `services/authentication.js`, CRUD in `services/records.js`, campus board in `services/campus.js`, pull-to-refresh in `components/ui.js` |

Labs 09 and 15 are examinations.
