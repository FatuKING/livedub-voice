<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-horizontal-dark.svg">
    <img alt="LiveDub Voice" src="docs/images/logo-horizontal.svg" width="320" height="60">
  </picture>
</h1>

**A real-time voice interpreter for calls and games on Windows.** Hear everyone in your language, and let them hear you in theirs, without them installing anything.

[![CI](https://github.com/FatuKING/livedub-voice/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/FatuKING/livedub-voice/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/FatuKING/livedub-voice?label=release)](https://github.com/FatuKING/livedub-voice/releases/latest)
[![License: MIT](https://img.shields.io/github/license/FatuKING/livedub-voice)](LICENSE)

### [⬇ Download for Windows](https://github.com/FatuKING/livedub-voice/releases/latest/download/LiveDub-Voice_x64-setup.exe)

Windows 10 (2004+) and 11, 64-bit · Free and open source · Bring your own OpenAI API key

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Requirements](#requirements)
- [Install](#install)
- [Quick start](#quick-start)
- [Costs and how to keep them low](#costs-and-how-to-keep-them-low)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Captions overlay](#captions-overlay)
- [Privacy and consent](#privacy-and-consent)
- [Limitations and FAQ](#limitations-and-faq)
- [Troubleshooting](#troubleshooting)
- [Build from source and contributing](#build-from-source-and-contributing)
- [License and acknowledgements](#license-and-acknowledgements)

## What it does

LiveDub Voice sits between you and your call or game app (Discord, Google Meet, Microsoft Teams, WhatsApp Web, in-game voice chat) and works like a simultaneous interpreter, in both directions at once:

- **Incoming (others → you):** it listens to one app, or to the whole system except itself, and plays the translation in your headphones. The original audio keeps playing underneath at a lower volume, so you still hear tone and laughter.
- **Outgoing (you → others):** it listens to your microphone, translates what you say and plays it into a virtual audio cable. Your call or game app uses that cable as its microphone, so the others hear you in their language. **They don't need to install anything.**

```
Other people ─► LiveDub Voice ─► translated into your language  ─► your headphones
Your mic     ─► LiveDub Voice ─► translated into their language ─► virtual cable ─► call/game app
```

- **Any language in, 13 languages out.** The spoken language is detected automatically. Each direction translates into the language you choose: Chinese, English, French, German, Hindi, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Spanish or Vietnamese (every output language the model supports).
- **Live captions** of both directions in the panel, plus an optional floating [captions overlay](#captions-overlay) on top of your call or game.
- **Built for long sessions:** it only sends audio while someone speaks, turns a direction off after a few minutes of silence, shows minutes and estimated cost, and can stop at a spending cap.
- **Stays out of the way:** runs in the system tray, with global keyboard shortcuts and optional push-to-talk that work while a game has the focus.
- **Panel in English and Spanish**, light and dark theme following Windows.

LiveDub Voice uses **your own OpenAI API key**. Voice translation uses [`gpt-realtime-translate`](https://developers.openai.com/api/docs/guides/realtime-translation). **Captions only** uses [`gpt-realtime-2.1-mini`](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini) with text output. You pay OpenAI directly for what you use.

## Screenshots

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/images/home-light.jpg">
        <img alt="Home: both directions live, with captions of what you hear and what others hear" src="docs/images/home-dark.jpg">
      </picture>
      <p align="center"><b>Home</b>: both directions, live captions</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/images/settings-light.jpg">
        <img alt="Settings: incoming and outgoing languages, source app, headphones, microphone and virtual cable" src="docs/images/settings-dark.jpg">
      </picture>
      <p align="center"><b>Settings</b>: languages, apps and devices</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/images/usage-light.jpg">
        <img alt="Usage: minutes and estimated cost per session, today and this month" src="docs/images/usage-dark.jpg">
      </picture>
      <p align="center"><b>Usage</b>: minutes and estimated cost</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/images/onboarding/4-cable-found-light.jpg">
        <img alt="First-run setup: the virtual microphone step found VB-CABLE" src="docs/images/onboarding/4-cable-found-dark.jpg">
      </picture>
      <p align="center"><b>First-run setup</b>: key, headphones, virtual mic</p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <picture>
        <source media="(prefers-color-scheme: light)" srcset="docs/images/overlay/overlay-light-locked.jpg">
        <img alt="Captions overlay: a translated caption floating over a game" src="docs/images/overlay/overlay-dark-locked.jpg">
      </picture>
      <p align="center"><b>Captions overlay</b> over a game (click-through)</p>
    </td>
  </tr>
</table>

Screenshots use sample data. More in the [design notes](docs/design.md).

## Requirements

- **Windows 10 version 2004 or later, or Windows 11** (64-bit). macOS and Linux are not supported.
- **Your own [OpenAI API key](https://platform.openai.com/api-keys)**, on an account with a payment method and credits.
- **Headphones** (strongly recommended). With speakers, your microphone picks up the translation of the others and sends it back into the call as an echo.
- **A virtual audio cable** for the outgoing direction only, such as the free [VB-CABLE](https://vb-audio.com/Cable/). VoiceMeeter and Virtual-Audio-Driver work too. LiveDub Voice never installs drivers; it detects common cables and tells you if none is found. Translating what you _hear_ needs nothing extra.
- An internet connection.

## Install

1. **[Download the installer](https://github.com/FatuKING/livedub-voice/releases/latest/download/LiveDub-Voice_x64-setup.exe)** (`LiveDub-Voice_x64-setup.exe`), or pick a version on the [Releases page](https://github.com/FatuKING/livedub-voice/releases).
2. **Run it.** It installs for your Windows user only (into `%LOCALAPPDATA%\LiveDub Voice`), so it **does not ask for administrator rights**. Pick the installer language (English or Spanish). It adds a Start menu shortcut and, unless you untick it on the last page, a desktop shortcut.
3. **SmartScreen warning.** The installer is not code-signed yet, so Windows may say **"Windows protected your PC"**. Click **More info**, check that the app is _LiveDub Voice_, then click **Run anyway**. The warning goes away once the project signs its builds.
4. If WebView2 (the Microsoft component that draws the panel) is missing, the installer downloads it from Microsoft. It is already part of Windows 11 and up-to-date Windows 10.
5. For outgoing translation, install a virtual cable such as [VB-CABLE](https://vb-audio.com/Cable/): unzip it, run `VBCABLE_Setup_x64.exe` as administrator and restart Windows if it asks.

<details>
<summary><b>Verify the download (checksums)</b></summary>

Each release has a `SHA256SUMS.txt` file, and the same hashes are in the release notes. In PowerShell, in the folder where you downloaded it:

```powershell
Get-FileHash .\LiveDub-Voice_x64-setup.exe
```

The `Hash` must match the line for that file in `SHA256SUMS.txt`.

</details>

### Update and uninstall

- **Update from 0.1.0** by running the new Windows installer once. It replaces the old version and keeps your settings, usage history and API key.
- **Future updates** appear when you launch LiveDub Voice. Choose **Update now** to download, verify, install and restart, or **Later** to keep working. You can reopen the offer or check again under **Settings → Updates**. Stop translation and microphone tests before installing. Reopening a window from the tray keeps the current session.
- **Uninstall:** _Windows Settings → Apps → Installed apps → LiveDub Voice → Uninstall_. By default your data is **kept**, so a reinstall picks up where you left off. Tick **"Delete the application data"** in the uninstaller to remove everything:

| What                       | Where                                                 | Kept by default |
| -------------------------- | ----------------------------------------------------- | --------------- |
| Settings and usage history | `%APPDATA%\io.github.fatuking.livedubvoice`           | Yes             |
| Logs                       | `%LOCALAPPDATA%\io.github.fatuking.livedubvoice\logs` | Yes             |
| Your OpenAI API key        | Windows Credential Manager                            | Yes             |
| The app                    | `%LOCALAPPDATA%\LiveDub Voice`                        | No              |

## Quick start

### 1. First-run setup

The first launch walks you through a short setup. Every step can be skipped and done later in Settings, and _Settings → Run setup again_ brings it back.

1. **Welcome and app language** (System, English or Spanish).
2. **OpenAI API key:** create one at [platform.openai.com/api-keys](https://platform.openai.com/api-keys) and paste it. LiveDub Voice checks it for free (no credits spent) and stores it in Windows Credential Manager.
3. **Headphones:** pick them right there; the translation of others plays on them.
4. **Virtual microphone:** if a virtual cable is found, LiveDub Voice sends your translated voice to it (_CABLE Input_ for VB-CABLE) and tells you which microphone to pick in your call (_CABLE Output_); if not, three short steps to install VB-CABLE.
5. **Privacy and guide:** what is sent where (see [below](#privacy-and-consent)) and the quick guide, also available on Home under **How to use**.

### 2. The two halves of every setup

Each app below needs the same two things. Do them once; LiveDub Voice remembers them.

- **Incoming (hear others):** in _Settings → Incoming_, choose **Translate audio from → One app** and pick the app the call runs in, or **Whole system** (everything except LiveDub Voice). Pick your headphones and the language you want to hear. Then press **Start incoming** on Home.
- **Outgoing (others hear you):** in _Settings → Outgoing_, pick your real microphone, set **Virtual cable** to the cable's playback side (**CABLE Input** for VB-CABLE) and pick the language the others should hear. In the call or game app, choose the cable's recording side (**CABLE Output**) as the microphone, **not your real microphone**: LiveDub Voice already listens to it. Then press **Start outgoing** on Home.

The app list only shows apps that are playing or recently played sound: if yours is missing, play something in it (join the call) and press **Refresh apps**.

### 3. App by app

| App                    | Microphone in the app (outgoing)                                                                                                                                                              | App to capture (incoming)                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Discord**            | _User Settings → Voice & Video → Input Device_ → **CABLE Output**                                                                                                                             | **Discord** (also when you play: game voice that runs through Discord is captured here)                                    |
| **Google Meet**        | In the call, _Settings (gear icon) → Audio → Microphone_ → **CABLE Output**                                                                                                                   | Your browser, for example **Google Chrome** or **Microsoft Edge**                                                          |
| **Microsoft Teams**    | _Settings → Devices → Microphone_ → **CABLE Output**                                                                                                                                          | **Microsoft Teams**                                                                                                        |
| **WhatsApp Web**       | Uses the browser's microphone: the camera/microphone icon in the address bar, or the browser's site settings → **CABLE Output**                                                               | Your browser                                                                                                               |
| **In-game voice chat** | The game's voice chat settings → _Input device_ → **CABLE Output**. If the game has no such option, make **CABLE Output** the default recording device in _Windows Settings → System → Sound_ | The game's executable, or **Whole system** if its voice chat runs in another process (a launcher) or the game isn't listed |

Tips:

- Capturing a browser captures **all its tabs**, so a video playing in another tab gets translated too. Close it, or use a different browser for the call.
- **Whole system** also lowers and translates every other sound on the PC (music, notifications). Choosing one app is cleaner.
- With **Whole system**, LiveDub Voice never captures its own translation, so there is no feedback loop.

### 4. While it runs

- Home shows each direction's state (_Live_, _Reconnecting_…), a **Speaking / Listening** indicator and the live captions.
- **Original audio volume** (_Settings → Incoming_, default 20 %) sets how loud the original voices stay under the translation. A new value applies as soon as you save, even while incoming runs; the apps get their volume back when the translation stops.
- **Closing the window does not quit:** LiveDub Voice keeps translating from the system tray, next to the clock. The tray menu opens the window, starts or stops each direction, shows or hides the captions overlay, and quits. To make the close button quit instead, turn on _Settings → Window → Closing the window quits the app_.
- If the connection to OpenAI drops, the direction reconnects on its own (up to 6 attempts) without you doing anything.

## Costs and how to keep them low

**Captions only** sends short audio clips to OpenAI and requests text output. The Usage screen estimates the cost from each response's audio input, text input and text output tokens using [OpenAI's rates](https://developers.openai.com/api/docs/pricing). The estimate uses the voice rate if token details are missing. Savings vary with the amount of speech, the number of requests and the length of the translation.

**Voice translation** costs an estimated **$0.034 per audio minute, per direction**. If both directions sent audio non-stop, that would be about **$2 per hour per direction, $4 per hour with both**. In practice it is usually much less, because LiveDub Voice only sends audio while someone speaks:

- **Voice detection** (_Settings → Voice detection → Don't send silence_, on by default): silence is not sent to OpenAI. Each phrase is sent with a short moment before it and about a second after it, so the model can finish it. Steady loud sound, like game music in the incoming direction, counts as voice and is sent.
- **Auto-off** (_Turn off when nobody speaks_, default 5 minutes): a direction that hears no speech for that long turns itself off, so a forgotten translation doesn't keep running.
- **Push-to-talk** (_Settings → Outgoing → Send your voice → Push-to-talk_): only what you say while holding the key (plus about a second after you let go) is sent. See [Keyboard shortcuts](#keyboard-shortcuts).
- **Run only the direction you need.** If you understand the others, use outgoing only, and the other way round.
- **Spending cap** (_Usage → Spending cap_, off by default): a daily and/or monthly limit in US dollars. From 80 % Home and Usage warn you; at 100 % the translations stop. You can then keep going for the rest of the day or raise the cap.
- **Set a budget in OpenAI's dashboard.** This is the real safety net: LiveDub Voice's numbers are an estimate, OpenAI's limit is the one that's enforced. The Usage screen links to it.

> [!IMPORTANT]
> The **Usage screen is an estimate** counted on your computer, not your OpenAI bill. The real bill is on [platform.openai.com](https://platform.openai.com/usage). OpenAI does not document exactly what a billed minute measures. LiveDub Voice assumes it is the audio sent (so silence that is never sent is not billed) and counts exactly that. If OpenAI actually bills the time a session is open, auto-off is what limits the cost. Comparing the Usage screen with OpenAI's dashboard after a long, mostly silent session will tell; please [open an issue](https://github.com/FatuKING/livedub-voice/issues) if they differ.

## Keyboard shortcuts

Global shortcuts work while the window is hidden in the tray and a game or call has the focus.

| Action                                         | Default      |
| ---------------------------------------------- | ------------ |
| Turn incoming on or off                        | `Ctrl+Alt+I` |
| Turn outgoing on or off                        | `Ctrl+Alt+O` |
| Turn both on or off                            | `Ctrl+Alt+B` |
| Show or hide the captions overlay              | `Ctrl+Alt+T` |
| Push-to-talk (hold; only in push-to-talk mode) | `F8`         |

- **Change them** in _Settings → Keyboard shortcuts_: click **Change**, press the new combination (Esc cancels), then **Save**. Each one can be cleared, and **Reset to defaults** brings the defaults back.
- An optional quiet **sound cue** in your headphones confirms each change: rising = on, falling = off, two low tones = could not start.
- While LiveDub Voice runs, Windows **reserves** these combinations for it, so other apps stop receiving them. That's why letters, numbers and other typing keys need `Ctrl`, `Alt` or `Win`; function keys (`F1`–`F24`), `Pause`, `Scroll Lock` and `Insert` also work alone.
- A combination that another app already uses, or that types a character on your keyboard layout (`AltGr` is `Ctrl+Alt`: Polish `AltGr+O` = ó), is not used, and Settings says why.
- A modifier on its own and mouse buttons can't be shortcuts. To use a mouse side button, map it to `F13`–`F24` in the mouse's software.
- **Push-to-talk:** start the outgoing translation as usual; while it runs, only what you say while holding the key is sent. While outgoing is off, the key does nothing. Home shows _Talking_ while you hold it.

The shortcuts use Windows' `RegisterHotKey`: no keyboard hook and nothing injected into other apps.

## Captions overlay

Both Home and the floating window hold each caption still for at least two seconds, longer for more text. A short pause or a sentence ending releases the next block once the reading time has passed. The overlay fits up to two lines per speaker.

For a movie or call, select **Settings → Incoming → Captions only**, choose the app and target language, then **Save** and **Start incoming**. Restart that direction if it is running. The original volume stays unchanged. The text can lag by a few seconds while the app collects a phrase (up to four seconds of audio) and waits for the translation. Continuous speech can be split mid-sentence. If you select **Captions only** for outgoing audio, the translation of your microphone appears locally and no audio goes to a virtual cable.

The floating window can show what others say (default), what you say, or both. Turn it on from Home, _Settings → Captions overlay_, the tray menu or `Ctrl+Alt+T`. It never takes the focus from your game.

- **Locked** (default): clicks go through it to the app below. **Unlock to move and resize** it, then press **Lock**. It comes back where you left it, also on a second monitor; **Reset position** puts it back at the bottom of the main screen.
- Choose the text size and how dark the background is; changes apply at once.
- It shows over windowed and **borderless fullscreen** games, not over **exclusive fullscreen** ones (see [FAQ](#limitations-and-faq)).

## Privacy and consent

- **Audio goes only to OpenAI**, streamed under your API key and [OpenAI's terms](https://openai.com/policies/), and to nobody else. LiveDub Voice keeps no recordings.
- **Update checks** contact GitHub Releases at startup and on request. They send no audio, API key, settings or usage history. The installer downloads only after you approve it.
- **No telemetry.** No usage data, analytics or crash reports are collected. Minutes and costs are counted on your computer only.
- **Your API key** is stored in Windows Credential Manager, never in plain text or in the logs. The panel never even reads it back: it only knows whether a key is set and its last four characters.
- **Tell the others you use a translator.** The incoming direction sends the voices of the people you talk with to OpenAI. Let them know, and follow the rules of the call, server or game.

## Limitations and FAQ

**How long is the delay?**
A few seconds. The model translates in chunks as people speak, so the translation always trails the speaker. The goal is about 1–2 seconds end to end; in the project's own test sessions the translated speech started about 4 seconds after the speaker began. LiveDub Voice's audio pipeline adds very little on top of the model. It works well for conversations and team chat, less well for fast back-and-forth.

**Can I choose the translated voice?**
No. The model adapts its voice to the speaker; there is no voice selection, custom prompts or glossaries.

**What if someone already speaks my language?**
The model may stay silent for speech that is already in the target language. That's why the original audio keeps playing underneath (ducked): you still hear them directly.

**Is it safe with anti-cheat systems?**
It is designed to be: LiveDub Voice never injects into or reads the memory of game processes. It captures audio through the standard Windows audio API (WASAPI process loopback) and registers shortcuts with `RegisterHotKey`. No anti-cheat vendor has reviewed it, though, so the project can't guarantee every game's policy.

**Why doesn't the overlay show over my game?**
Games in **exclusive fullscreen** draw over every window; showing on top of them would mean injecting into the game, which LiveDub Voice never does. Switch the game to borderless or windowed fullscreen.

**Is silence billed?**
LiveDub Voice assumes OpenAI bills the audio sent, and doesn't send silence (see [Costs](#costs-and-how-to-keep-them-low)). This has not been confirmed against an OpenAI invoice yet.

**What happens during a long pause?**
The connection stays open while nobody speaks. If OpenAI closes it, LiveDub Voice reconnects on its own. How OpenAI treats sessions that receive no audio for many minutes has not been measured yet.

**Does it work on macOS or Linux?**
No, only Windows 10 (2004+) and 11. Per-app audio capture relies on a Windows API.

**Can I use another AI provider or a local model?**
LiveDub Voice currently uses OpenAI for both voice and text-only translations.

## Troubleshooting

Logs are in `%LOCALAPPDATA%\io.github.fatuking.livedubvoice\logs` (they never contain your API key).

<details>
<summary><b>"OpenAI rejected the API key"</b> (invalid or expired key)</summary>

The key was mistyped, revoked or expired. Create a new one at [platform.openai.com/api-keys](https://platform.openai.com/api-keys), paste it in _Settings → OpenAI → Replace API key_ and press **Save and validate**. If it says _"This OpenAI account cannot use gpt-realtime-translate"_, the key's project doesn't have access to the model: check the project's model permissions in OpenAI's dashboard.

</details>

<details>
<summary><b>"Your OpenAI account has no credits or quota left"</b></summary>

The key check is free, so a key on an account without credits still shows as valid until audio is sent. Add a payment method or credits under _Billing_ on [platform.openai.com](https://platform.openai.com), and check that your OpenAI budget isn't used up.

</details>

<details>
<summary><b>No virtual cable detected</b></summary>

Install [VB-CABLE](https://vb-audio.com/Cable/) (run `VBCABLE_Setup_x64.exe` **as administrator**) and restart Windows if it asks. Then press **Refresh devices** in Settings (or **Check again** in the setup). LiveDub Voice recognises VB-CABLE, VoiceMeeter and Virtual-Audio-Driver by name, but you can pick any playback device as the outgoing **Virtual cable**.

</details>

<details>
<summary><b>The others don't hear me</b></summary>

- On Home, outgoing must be **Live**. In push-to-talk mode, hold the key while you speak.
- In the call or game app, the microphone must be **CABLE Output**, and in LiveDub Voice the outgoing **Virtual cable** must be **CABLE Input** (the two sides of the same cable).
- In _Settings → Outgoing_, check that the **Microphone** is your real one; **Test microphone** shows its level. If the indicator never says _Speaking_, your microphone may be too quiet: raise it in Windows sound settings.
- If you speak the language the others hear, the model may not repeat it.
- If words get lost, the call app's automatic input sensitivity or noise suppression may be cutting the translated voice: try lowering them.

</details>

<details>
<summary><b>The others hear an echo of themselves</b></summary>

Your microphone is picking up the incoming translation from your speakers. Use headphones, and pick them in _Settings → Incoming → Headphones_.

</details>

<details>
<summary><b>"The app chosen in Settings is not running"</b></summary>

Open the app (and join the call), or switch _Translate audio from_ to **Whole system**. Incoming also stops if the captured app is closed while it runs.

</details>

<details>
<summary><b>I closed the window but LiveDub Voice is still running</b></summary>

That's on purpose: closing hides it to the system tray (next to the clock; check the hidden icons arrow) and the translations keep going, like Discord. Quit from the tray icon's menu (**Quit**) or from _Settings → Window → Quit LiveDub Voice_. To make the close button quit, turn on _Closing the window quits the app_.

</details>

<details>
<summary><b>A shortcut doesn't work</b></summary>

Settings shows a note under each shortcut that Windows refused (another app already uses it) or that types a character on your keyboard layout. Pick another combination.

</details>

Still stuck? [Open a bug report](https://github.com/FatuKING/livedub-voice/issues/new/choose).

## Build from source and contributing

Contributions are welcome! [CONTRIBUTING.md](CONTRIBUTING.md) explains how to set up the project (Node.js, pnpm, Rust with MSVC), run it without an OpenAI key using the built-in fake translator, run the checks and open a pull request. How releases are cut is in [docs/releasing.md](docs/releasing.md), and the panel's design system in [docs/design.md](docs/design.md).

Quick version:

```bash
pnpm install
pnpm tauri dev
```

The app is built with [Tauri 2](https://v2.tauri.app/): a Rust core handles audio and the OpenAI connection, and a React + TypeScript panel handles settings, captions and usage.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md), and report security issues privately as described in [SECURITY.md](SECURITY.md).

## License and acknowledgements

[MIT](LICENSE) © 2026 Facundo Cozzani

- Translation by OpenAI's `gpt-realtime-translate` and `gpt-realtime-2.1-mini` models.
- [VB-CABLE](https://vb-audio.com/Cable/) by VB-Audio is the virtual cable the guides use.

LiveDub Voice is an independent project, not affiliated with or endorsed by OpenAI, VB-Audio, Discord, Google, Microsoft or WhatsApp. Their names are used only to describe compatibility.
