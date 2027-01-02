# MoeFlow Frontend Project
[![GitHubStars](https://img.shields.io/github/stars/moeflow-com/moeflow-frontend)]()
[![GitHubForks](https://img.shields.io/github/forks/moeflow-com/moeflow-frontend)]()
[![Chinese README](https://img.shields.io/badge/README-Chinese-red)](README_zh.md)
[![English README](https://img.shields.io/badge/README-English-blue)](README.md)

**Due to API adjustments, please update the MoeFlow backend to Version 1.2.9-rc2 before continuing to use.**

## Deployment

For non-developers, it is recommended to refer to [moeflow-deploy](https://github.com/moeflow-com/moeflow-deploy) and use Docker and docker-compose for deployment.

## Tech Stack

- Core
  - react
  - react-router // Routing
  - emotion // CSS in JS
  - react-intl // i18n
  - redux
    - react-redux
    - redux-saga // Side effects handling
  - immer.js // Immutable object handling
- UI
  - antd
  - antd-mobile
  - classnames
  - fontawesome
- Other
  - pepjs // Pointer event polyfill
  - bowser // Browser detection
  - why-did-you-render // Performance optimization
  - lodash // Utility library
  - uuid
  - fontmin // Font minification

## Local Development

1. Install the recent LTS version of Node.js, such as v18 or v20.
2. Run `npm install` to install dependencies.
3. Run `npm start` to start the Vite development server.
    - The development server includes API reverse proxying. By default, requests to `localhost:5173/api/*` are forwarded to `localhost:5000/*` (local moeflow-backend development version address).
    - This configuration can be modified in `vite.config.ts`. For instance, you can use a public server instead of the local moeflow-backend.
4. Run `npm build` to build the frontend code for production. **Note** that the backend address used will be configured in `.env`.
    - If `.env` is not created, the default value is `/api`.

If deploying on hosting services like `Vercel`, you can set `REACT_APP_BASE_URL` to the corresponding backend API address in the hosting environment variables.

## Project Configuration

If your translation team is translating from a language other than Japanese (ja) to Traditional Chinese (zh-TW), you can modify the corresponding configuration in `src/configs.tsx` (the file has comments). Common language codes include:

- `ja` Japanese
- `en` English
- `ko` Korean
- `zh-CN` Simplified Chinese
- `zh-TW` Traditional Chinese

## Version Updates

### Version 1.0.0

First open-source version of the MoeFlow frontend and backend.

### Version 1.0.1

1. Fixed some data processing and interface bugs.
2. Adjusted default initialization settings, reducing the need to modify only the environment variable `REACT_APP_BASE_URL` to point to your backend address.
3. Adjusted the directory structure for generating static files, making joint frontend and backend deployment easier.
4. Updated the "Create Team" and "Create Project" pages for smoother content submission. **(Please use the latest backend version to avoid data format issues!)**
5. Configurable website titles and other content; search for the corresponding terms in `src/locales` to modify.

### Version 1.0.3

(The final stable version of the old architecture. If you encounter issues with new versions, consider reverting to this version.)

1. Added support for setting and displaying homepage HTML/CSS.
2. Builds both linux-amd64 and linux-aarch64 images. Deployment on ARM machines is now possible.

### Version 1.1.0

1. Replaced create-react-app and webpack with Vite for build.

### Version 1.1.1

- i18n: Added English locale.
- EXPERIMENTAL: Assisted translation with manga-image-translator.
- Dependency updates.
- Minor fixes.

### Version 1.2.0 (Shoreline Custom Edition)

#### Core & Full-Stack Features
- **Independent Preview Image Compression**: Separated generation of thumbnails and resampled previews for faster loading.
- **Quick Staff Assignment on Project Cards**: Directly assign and edit project workers from project cards without navigating into details.
- **User Aliases**: Supported custom site-wide aliases, team creator overrides, and preferred display name switching.
- **Real-Time Project List Polling & Presence**: Presence heartbeat mechanism with live active editor badges and list diff change notifications.
- **Search Projects by Member / Across Project Sets**: Multi-set and cross-team project searches filtered by specific worker and role.
- **Send Proofread Draft via Email**: Trigger proofread review emails from the image translator with side-by-side diffs and CC support.
- **Import Comics from TG Bot**: Integrated with backend archive-import tasks to easily create projects from external bots like Telegram.

#### Frontend-Specific Enhancements
- **Special Character Editor**: Customizable quick-character buttons, keyboard shortcuts, and canvas-background cheatsheet guide.
- **Comprehensive Dark Mode**: Deep Dark Mode adaptation across image selector, pagination, floating badges, with anti-flash styling and image brightness adjustment.
- **Mobile Long-Press Delete Tag**: Optimized touch interactions on mobile devices to easily delete or manage tags.
- **Streamlined Keyboard Navigation**: Proofread sending hotkeys, input-focus safeguards, and smooth mode toggles.

### Version 1.2.1

- **Project Member Editor Mobile Adaptation**:
  - Fixed negative coordinate calculation on narrow screens causing off-screen clipping; switched to centered modal dialog with backdrop on mobile viewports (<= 640px).
  - Refactored full-mode role list into a horizontally scrollable tab bar on mobile, providing full screen width for the member panel.
  - Refactored simple-mode layout to single column on narrow screens (<= 480px), enhanced touch targets, and prevented text overflow.

### Version 1.2.2

- **Open Qualification Mode Recruiting Fix**: In open qualification mode, ordinary members can invite other members and assign positions without being blocked as "unqualified"; self-claimed positions keep their tags when assigned directly.
- **Proofread Textarea Avatar Overlap Fix**: Fixed the avatar obscuring text inside the image translator's proofread draft textarea.

### Version 1.2.3

- **Same-Name Member Deduplication**: Typing a name and pressing Enter in the quick worker editor (EditWorkers) now assigns the role to the first joined member with the same project display name (registered user first, then external alias) instead of stacking duplicate external records.
- **Hard Delete for External Aliases**: Added a hard-delete entry in the member list (project owner or team creator only, with a confirmation dialog) that permanently removes an external alias and frees its `(project, external_id)` unique slot.
- **Bind Flow Improvements**: External members now show the bind entry in both active and removed states; bind failures recognize both the `identityCode` string and the legacy 5109 numeric code as a concurrent-merge fallback.
- **API & i18n**: Added the `hardDeleteProjectMember` API and an `identityCode` field on the failure result type; added hard-delete related messages (zh-CN, en, messages.yaml).

### Version 1.2.4

- **Quick Worker Editor Role Row Separation**: Roles in the quick worker editor (EditWorkers) are now rendered in dedicated rows, improving readability and usability with dense member configurations.
- **Optional Frontend Module System**: Introduced a directory-presence based modular architecture under `src/modules`, providing generic slots, routes, and menu contributions while enforcing strict decoupling (C1).
- **Partner Work Search & Duplicate Check Alert**: Added partner catalogue search for conflicting works, presenting top-of-project alerts with suspected titles, progress, and retry actions.
- **Alert & Prompt Box Dark Mode Adaptation**: Fully adapted Ant Design alert boxes (`ArchiveImportProgress`, `ZitengCheckAlert`), progress bars, danger buttons, and tags to the dark theme.
- **Clear Duplicate Check Verdict Banner**: When a check determines no collision, displays a subtle, near-background green banner below the file search bar. Expands on first visit, retracts to a thin 3px green line on hover-away, and re-expands on hover without displacing card positions or blocking card interactions. On mobile, stays expanded at the top of the cards and naturally scrolls out of view.
- **State Deduplication & Full i18n**: Shared query state via `useZitengCheck` to prevent duplicate polling, with full bilingual localization across all strings.

### Version 1.2.5

- **In-Page File Ordering Editor & Reset**: Added entry and exit for file ordering edit mode in project file lists; supports drag-and-drop reordering, quick position selection, one-click reset to default order with live preview, and unsaved changes navigation guard. Limited to project managers and team creators with persistent ordering.
- **Dark Mode Adaptation for File Order Editor**: Replaced hardcoded styles with CSS theme variables, aligned drag-and-drop indicators with theme primary colors, and fully adapted disabled button states, text contrast, and image brightness dimming.
- **Direct & CDN Route Dynamic Switching**: Added a "Switch Route" toggle in DashboardMenu, allowing seamless switching between "Direct (Recommended)" and "Global CDN" routes; dynamically rewrites API endpoints and image/media URLs according to selected route with local storage persistence.
- **Identity Tags & i18n Bug Fixes**: Preserved tag code keys in identity tag metadata mapping; fixed localized display of third-party raw_provider strings in team policies.

### Version 1.2.6

- **Notification Center (Inbox)**: A new notification workspace aggregating system / team / project / personal messages, with scoped composers filtering recipients by everyone, managers, worker qualifications or positions, and specific members. Site admins can browse, search, and withdraw messages with a second confirmation. Invitations are integrated into the workspace, replacing the standalone entry. New messages arrive via a shared conditional sync with non-intrusive update hints, replacing multiple independent auto-refresh timers.
- **Inline Proofread Tips**: In proofread mode, typing `_` slides out an inline tip box; arrow keys switch between translation and tip, Enter confirms, and clearing the content then pressing Enter deletes the tip. Previously submitted tips can be reopened and edited. The tip box auto-collapses after the cursor leaves the trigger character so it never covers the proofreading area.
- **In-Canvas Proofread Draft Sending**: The quick-symbol cheatsheet panel in proofreader/god modes gains a "send proofread draft" button sharing one confirm dialog with the settings entry, with a unified persisted CC choice.
- **Symbol Panel as a Slide-Out Drawer**: The proofread-mode symbol toolbar is consolidated into a "special symbols" button with a semi-transparent panel sliding up from behind the button bar; a shared quick-symbol hotkey hook is extracted, and the tip-box layering, full-row click areas, and selection highlighting are unified.
- **Two-Level Project Position Locks**: A position-lock card on the member management page (operable by the team creator only, read-only notice for others) — the level-1 master switch locks the project admin tag and team custom tags, and level-2 optionally locks selected worker roles. Locked options are disabled in the member editor and quick workers panel, and removal buttons for members holding locked tags are gated accordingly. Fully bilingual (zh/en).
- **Permission & Entry Fixes**: Regular members can view the project worker list read-only; the site administrator assignment entry is shown only to the configured site owner; restored the mobile top-right theme toggle shortcut.
- **UI & Modularization**: Restored toolbar right alignment and the file card top gap; extracted optional features such as direct/CDN route switching into optional modules (`network_route`), introducing a shared responsive toolbar component and improved mobile preview controls.

### Version 1.2.7

- **Storage Pool Admin Page**: Manage pool sources, toggle daily scanning, edit run quotas, and inspect migration records with originals/exports breakdown; the site-wide usage card shows total project usage plus cover, resampled and export sizes separately.
- **Project Storage Controls**: Project settings gain a storage-move section (site admin only) with current location, target picker, "move here", a lock switch and the latest migration progress. The move API handles migration, restore and pool-to-pool transfer; locked projects are excluded from scanning and cannot be moved or retried.
- **Capacity Badges**: Project and image cards show a size badge left of the progress bar, coloured by size, with exact bytes on hover.
- **Migration Visibility**: Transfer records render direct moves as "source A → source B"; the project route reports an editing heartbeat (throttled keydown/input) so the scanner does not treat projects being edited as cold.
- **Proofread Draft Marker Layout**: Team settings gain a creator-only section to toggle the proofread-draft marker and adjust its dot opacity. The marker is baked with the configured alpha while numbers stay opaque, and a change re-bakes the images so every recipient sees the same layout.
- **Image Translator Polish**: Unified symbol panel across proofread/translate/raw modes with persisted open state, shared function-bar buttons, a drag-resizable bottom panel, a configurable tip trigger character, and a fixed sidebar notification bell colour.

### Version 1.2.8

- **Label Snapshots & Creator Attribution**: Added label snapshot create/restore/merge actions in project file lists and displayed label creator attribution with tooltips in overview and proofread lists.
- **Storage Pool & Media Proxy Polish**: Showed the default storage source read-only, added a non-expiring reverse-proxied media URL option, gated storage pool menu/routes to site admins only, adapted storage pool views for dark mode, and ensured manual patrol scans pass `force=true` even when daily auto-selection is disabled.
- **PowerRename-Style Batch File Rename**: Added a batch rename modal under the file list "More" menu supporting plain text and regex search/replace (with `$1` capture groups), scope selection (filename / extension / both), case formatting, live preview with conflict/type validation, inline per-row override, and an expandable PowerToys-style placeholder cheatsheet (creation date/time `$YYYY`–`$f`, advanced counters `${start=...,increment=...,padding=...}`, random strings `${rstringalnum=N}` / `${rstringalpha=N}` / `${rstringdigit=N}` / `${ruuidv4}`).
- **Drag-to-Card Batch File Replace**: Added a file replace workspace under the "More" menu. On desktop, the staging media area is hidden by default and docks at the bottom when opened (pushing the card grid up without covering cards). Dragging local images directly onto a page card uploads to staging and binds the replacement immediately while waiting for explicit commit.
- **Project List Rounded Thumbnails & Toggle**: Widened the project card sidebar to dedicate the extra width to rounded project cover thumbnails, with a persisted toggle button to the left of the search filter button that switches back to the original compact width when disabled.
- **Project Settings Pin-to-Top Control**: Editing project metadata under `/setting/` no longer bumps project `edit_time`; added a localized "Refresh edit time to pin to top" button above "Save" in project base settings.

### Version 1.2.9-rc1

- **Unified "Order & Replace" Editor**: Merged the standalone file order editor into the file replace workspace (renamed to "排序与替换" / Order & Replace under the "More" menu) and removed the old order editor. Internal card drags can only reorder pages (never replace each other), while external files dragged from the OS file manager or staged items from the bottom media dock trigger replacement.
- **Shift Range Selection & Multi-Card Reorder**: Added Shift-click contiguous range selection (without Ctrl scattered selection), multi-card drag reordering, a pink vertical insertion line between cards as the drop target indicator, and removed distracting hover tooltips on card filenames.
- **Team-Level Default Project Languages**: Added configurable default source and target languages in team settings so new project forms automatically pre-select the team's defaults.
- **Storage Pool Usage Accuracy & Reconcile UI**: Updated the site-wide usage card to a 6-tile grid (total / original / cover / resampled / exports / projects), added per-source breakdowns with historical transferred-size cross-checks, surfaced unaccounted legacy project warnings, fixed missing `storagePool.usageCover` and `storagePool.usageResample` locales, and added a one-click "Reconcile usage" button to backfill sizes from completed transfer logs.
- **UI & Dark Mode Polish**: Moved the project card editing-status bar to the bottom to prevent button shift and kept the default cursor on the card body; adapted admin site settings (`Descriptions` storage overview and partner search headings) for dark mode; unified `useTitle` with a stack and synchronous `<head>` title cache to prevent custom site title fighting and initial `MoeFlow` flash.

### Version 1.2.9-rc2

- **Label Creator Visibility Toggle**: Hid label creator attribution by default in the image translator overview and proofread lists, with a persisted "Show label creator" switch in Translator Settings.
- **Fix Proofread Box Backspace Indent Overlap**: Fixed a Chromium/Blink `<textarea>` layout bug where deleting a leading newline via Backspace dropped first-line `text-indent`, causing text and caret to overlap the top-left icon/avatar.
