# Eole x64 HiDPI for foobar2000

A community-maintained modification of the [Eole theme](https://github.com/Ottodix/Eole-foobar-theme) for **foobar2000 64-bit**, based on [eepytofu's x64 adaptation](https://github.com/eepytofu/Eole-foobar-theme-x64). This version adds configurable HiDPI scaling and targeted interface fixes while retaining the original Eole layout and features.

**Requirements:** foobar2000 for Windows, 64-bit, version 2.26 or newer. Development and GUI checks used foobar2000 2.26.1 (x64) with JSplitter 4.3.4.

## What is different

- **HiDPI scaling:** `Foobar → Skin settings → Interface scaling`, with **Automatic (DPI)** and manual **100%, 125%, 150%, 175%, and 200%** modes.
- **Live interface scaling:** supported Eole JavaScript panels update fonts, layout, controls, artwork sizes, scrolling and hit-testing without restarting foobar2000 when switching the in-theme scale.
- **Interface fixes:** more consistent controls, title bar, cover views, lists, seekbar interactions and bottom shadows across the Library panels.
- **Biography refinements:** improvements to image retrieval and error handling. Biography has its **own font scaling**, separate from Eole's Interface scaling.
- **x64 adaptation features:** a dedicated Lyrics tab and an optional MilkDrop 2 Visualization tab, inherited from the x64 adaptation.
- **Regression tests and documentation:** 48 Node.js tests in [`tests/`](tests/) and technical notes in [`docs/hidpi/`](docs/hidpi/HIDPI-SCALING.md).

The scaling feature applies to supported Eole JS panels, not automatically to third-party ESLyric or MilkDrop views. See [supported panels and known limitations](docs/hidpi/HIDPI-SCALING.md).

## Preview

![Original Eole theme preview](https://raw.githubusercontent.com/Ottodix/Eole-foobar-theme/master/preview.png)

*Preview from the [original Eole theme](https://github.com/Ottodix/Eole-foobar-theme); shown as a visual reference. The current x64 HiDPI modification may differ.*

## Installation

1. **Close foobar2000** and back up your current Eole theme and Columns UI configuration if you are updating an existing installation.
2. Download the [`master` source archive of this repository](https://github.com/NeroWolfe75/foobar2000-eole-x64-hidpi/archive/refs/heads/master.zip). Extract it and copy the `themes` folder to your foobar2000 **profile** directory:
   - Standard installation: `%AppData%\foobar2000-v2`
   - Portable installation: the `profile` folder in the foobar2000 installation directory.
3. Install the required foobar2000 components via **File → Preferences → Components → Install...**, and restart the player:
   - [Columns UI](https://www.foobar2000.org/components/view/foo_ui_columns)
   - [JSplitter](https://github.com/dima-lur/jsplitter/releases) (4.3 or newer; 4.3.4 was tested)
   - [ESLyric](https://github.com/ESLyric/release/releases)
   - [Playback Statistics](https://www.foobar2000.org/components/view/foo_playcount)
4. Choose **Columns UI** as the user interface, either at the initial prompt or in **File → Preferences → Display**.
5. Go to **File → Preferences → Display → Columns UI**, select **Import**, and choose:
   `[FOOBAR_PROFILE_DIRECTORY]\themes\eole\columnsUI_eole_x64.fcl`
6. Open **Foobar → Skin settings → Interface scaling** to choose **Automatic (DPI)** or a manual scaling value.

Switching the in-theme scaling mode does not require a restart. If you change the Windows display DPI itself, restart foobar2000/JSplitter to ensure its panels obtain the new DPI.

### Optional configurations

- **Visualization:** install [MilkDrop 2](https://www.foobar2000.org/components/view/foo_vis_milk2), copy the repository's `milkdrop2` folder to the foobar2000 profile, then import `columnsUI_eole_x64_visualization.fcl` instead.
- **Last.fm playback counts:** install [Enhanced Playback Statistics](https://www.foobar2000.org/components/view/foo_enhanced_playcount), configure your username and select **Foobar → Skin settings → Play counts → Last.fm**. Keep the regular Playback Statistics component installed.
- **eepytofu's alternative layout:** copy `eslyric-data` to your profile and import `columnsUI_eole_x64_eepytofu.fcl`. This preset includes blurred cover backgrounds, round covers, a compact title bar, no ratings and no Visualization tab.
- **Tray icon:** under **File → Preferences → Display → Columns UI → Notification area**, enable **Use custom icon** and select an icon from `themes\eole\img\systray icons\`.

## Scaling and known limitations

Most Eole panels are accessible through **Foobar → Skin settings**. Panel-specific menus are also available by right-clicking; use **Shift + right-click → Configure** to find the associated script.

**Biography font size is separate.** On the NOW PLAYING tab, right-click Biography and choose **Options... → Panel Settings → Custom → Fonts**. Enable **Main**, then enter a `Name,Size,Style` value and apply it. For example, `Segoe UI Semilight,26,0` is a possible setting at 200% scaling, not a required value.

The theme caches album artwork for faster browsing. Its cache is built as covers are displayed; after changing artwork, right-click the affected cover and choose **Refresh this image**. Loading all cached covers at startup can increase memory usage.

Not every third-party view or interaction has been fully tested at every scale. Automated tests are not substitutes for GUI, memory or GDI-resource measurements. Read the [HiDPI guide](docs/hidpi/HIDPI-SCALING.md) for details.

## Testing

Run the 48 regression tests using Node.js from the Git repository root. No additional npm packages are required:

```powershell
Get-ChildItem .\tests\test-*.cjs | ForEach-Object {
    node $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "$($_.Name) failed" }
}
```

## Licensing and Attribution

Eole x64 HiDPI is an independent, community-developed modification of the original [Eole theme by Ottodix](https://github.com/Ottodix/Eole-foobar-theme), based on the [64-bit adaptation by eepytofu](https://github.com/eepytofu/Eole-foobar-theme-x64).

All rights to the original Eole theme, its visual assets, and third-party components remain with their respective copyright holders. The original authors and contributors are acknowledged in the Credits section, and the existing Git history is preserved.

This project includes additional HiDPI scaling functionality, interface refinements, compatibility improvements, and related testing and documentation.

No repository-wide redistribution license has been identified for the upstream Eole theme. Accordingly, this repository does not claim to grant permissions over third-party material beyond those provided by the respective copyright holders.

The maintainer welcomes requests concerning attribution, licensing, or the use of specific materials. Any substantiated rights concerns will be reviewed, and appropriate corrective action will be taken.

This project is independently maintained and is not affiliated with or officially endorsed by the original Eole developers or the foobar2000 project.

## Contributing

Bug reports and focused improvements are welcome through GitHub Issues and pull requests. Include your foobar2000, JSplitter and Windows DPI versions when reporting scaling problems.

## Origins and credits

This repository is derived from [Ottodix's original Eole](https://github.com/Ottodix/Eole-foobar-theme) and [eepytofu's 64-bit adaptation](https://github.com/eepytofu/Eole-foobar-theme-x64). Credit for the original theme, x64 port and incorporated panels belongs to their respective authors and contributors.

- [dima-lur](https://github.com/dima-lur) — [JSplitter](https://github.com/dima-lur/jsplitter)
- [TheQwertiest](https://github.com/TheQwertiest) — original [Spider Monkey Panel](https://github.com/TheQwertiest/foo_spider_monkey_panel)
- [marc2003](https://github.com/marc2k3) — original [JScript Panel](https://github.com/marc2k3/foo_jscript_panel)
- [T. P. Wang](https://hydrogenaud.io/index.php?action=profile;u=44175) — [WSH Panel Mod](https://code.google.com/archive/p/foo-wsh-panel-mod)
- [Br3tt (Falstaff)](https://www.deviantart.com/br3tt) — original code for many panels
- [WilB](https://github.com/Wil-B) — [Library Tree](https://github.com/Wil-B/Library-Tree) and [Biography](https://github.com/Wil-B/Biography)

This project is not affiliated with the foobar2000 developers or the upstream Eole maintainers.
