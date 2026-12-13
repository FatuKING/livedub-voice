/**
 * English panel strings: the source of truth for every user-visible string.
 *
 * Keys are English and nested by screen or component. `{name}` is replaced by a parameter; an
 * object with `one`/`other` is a plural picked by the `count` parameter. Every key here must
 * also exist in `es.ts` (the type check and a test enforce it).
 */
export const en = {
  updates: {
    title: "Updates",
    idle: "LiveDub checks GitHub for updates at startup.",
    checking: "Checking for updates…",
    current: "You have the latest version.",
    failed: "Could not check for updates. Check your connection and try again.",
    check: "Check for updates",
    available: "LiveDub {version} is available",
    review: "See what’s new",
    later: "Later",
    now: "Update now",
    restart:
      "Save any pending changes. LiveDub will restart automatically and keep your settings, API key and history.",
    downloading: "Downloading…",
    verifying: "Verifying signature…",
    installing: "Installing and restarting LiveDub…",
    busy: "Stop translation or the microphone test before updating.",
    download: "Download failed. Check your connection and try again.",
    verify:
      "Could not verify the signature or version. Installation was canceled for your safety.",
    install:
      "Could not start the installer. Close any other instances of LiveDub and try again.",
  },
  app: {
    navLabel: "Main",
    nav: {
      home: "Home",
      settings: "Settings",
      usage: "Usage",
    },
    version: "Version {version}",
    infoError: "Could not read app info: {error}",
  },

  // Translator language names come from `Intl.DisplayNames` (see `lib/languages.ts`).
  languages: {
    /** Source chip of a route: the translator detects the spoken language on its own. */
    auto: "Auto",
    /** The auto-detected source inside a sentence ("Any language to Spanish"). */
    anyName: "Any language",
    route: "{from} to {to}",
  },

  home: {
    captionsOnly: "Captions only",
    captionTitle: "Captions in {language}",
    captionLanguage: "Caption language",
    output: "Output",
    captionReconnect: "Reconnecting to OpenAI for captions…",
    captionTalking: "Translating your speech to text",
    title: "Home",
    description:
      "Two routes, one for each direction. Choose languages and devices in Settings.",
    settingsError: "Could not load settings: {error}",
    incoming: {
      captionHelp:
        "Original audio stays at its usual volume. Turn on the captions overlay to read over video.",
      eyebrow: "Incoming · others → you",
      title: "Hear others in {language}",
      start: "Start incoming",
      stop: "Stop incoming",
      level: "App audio",
      captions: "What you hear",
      captionsEmpty: "The translation of what others say shows up here.",
      help: "While it runs, the original audio plays at {volume} under the translation. It goes back to its volume when you stop.",
      blocked: {
        noApiKey: "Add your OpenAI API key in Settings to start.",
        outputMissing:
          "The headphones chosen in Settings are not connected. Plug them in, or choose another output.",
      },
      stopped: "The incoming translation stopped: {error}",
      autoOff: {
        one: "The incoming translation turned itself off after {count} minute without speech.",
        other:
          "The incoming translation turned itself off after {count} minutes without speech.",
      },
      reconnecting:
        "Lost the connection to OpenAI. Reconnecting… Until then the original audio plays at its lowered volume, without translation.",
    },
    outgoing: {
      captionHelp:
        "Only you see these captions. LiveDub sends no voice or text to others.",
      eyebrow: "Outgoing · you → others",
      title: "Others hear you in {language}",
      start: "Start outgoing",
      stop: "Stop outgoing",
      level: "Microphone",
      captions: "What others hear",
      captionsEmpty: "The translation of what you say shows up here.",
      help: 'In Discord / WhatsApp Web choose "CABLE Output" as your microphone.',
      notCable:
        "The output in Settings is not a known virtual cable. Others only hear you if their app records from it.",
      blocked: {
        noApiKey: "Add your OpenAI API key in Settings to start.",
        noOutput:
          "Choose the virtual cable (for example CABLE Input) as the output in Settings to start.",
        outputMissing:
          "The output chosen in Settings is not connected. Install or plug in the virtual cable, or choose another output.",
      },
      stopped: "The outgoing translation stopped: {error}",
      autoOff: {
        one: "The outgoing translation turned itself off after {count} minute without speech.",
        other:
          "The outgoing translation turned itself off after {count} minutes without speech.",
      },
      reconnecting:
        "Lost the connection to OpenAI. Reconnecting… Until then others hear nothing from you.",
      /** Push-to-talk mode. */
      pushToTalk: {
        hold: "Hold {key} to talk",
        talking: "Talking: others hear you",
        startFirst: "Start the outgoing translation to talk with {key}.",
      },
    },
    goToSettings: "Go to Settings",
    status: {
      idle: "Off",
      connecting: "Connecting…",
      live: "Live",
      reconnecting: "Reconnecting…",
      reconnectingAttempt: "Reconnecting {attempt}/{max}…",
      stopping: "Finishing translation…",
      error: "Error",
    },
    listensTo: "Listens to",
    playsOn: "Plays on",
    sendsTo: "Sends to",
    wholeSystem: "Whole system",
    defaultDevice: "Default device",
    defaultMicrophone: "Default microphone",
    shortcut: "Shortcut",
    notSet: "Not set",
    openSettings: "Open settings",
    howToUse: "How to use",
    hideGuide: "Hide guide",
    /** The voice indicator of a running direction. */
    /** The captions overlay switch. */
    overlay: {
      title: "Captions overlay",
      hint: "Shows the live captions over your call or game, so you do not need this window.",
      hintShortcut:
        "Shows the live captions over your call or game, so you do not need this window. Shortcut: {shortcut}.",
      settings: "Overlay settings",
    },
    voice: {
      label: "Voice",
      speaking: "Speaking",
      listening: "Listening",
      pausedHint: "Nobody is speaking: no audio is sent to OpenAI.",
      sendingHint: "Audio is being sent to OpenAI.",
      keyUpHint: "The push-to-talk key is up: no audio is sent to OpenAI.",
    },
  },

  settings: {
    title: "Settings",
    description:
      "Your OpenAI API key, and the languages, devices and app to translate for each direction.",
    uiLanguage: {
      eyebrow: "Panel",
      label: "App language",
      hint: "Language of this panel. System follows the Windows display language.",
      system: "System ({language})",
      saveError: "Could not save the app language: {error}",
    },
    loading: "Loading settings…",
    loadError: "Could not load settings: {error}",
    saveError: "Could not save settings: {error}",
    devicesError: "Could not list audio devices: {error}",
    saved: "Settings saved.",
    save: "Save",
    saving: "Saving…",
    refreshDevices: "Refresh devices",
    refreshing: "Refreshing…",
    incoming: {
      eyebrow: "Incoming",
      title: "Others → you",
      ariaLabel: "Incoming (others → you)",
      enabled: "Translate incoming audio",
      targetLanguage: "Translate others into",
      source: "Translate audio from",
      sourceSystem: "Whole system",
      sourceApp: "One app",
      sourceSystemHint: "Everything playing on this PC except LiveDub Voice.",
      sourceAppLabel: "App",
      sourceAppHint:
        "Includes its helper processes (browser tabs, call windows). Missing? Play something in it and refresh.",
      sourceAppChoose: "Choose an app…",
      sourceAppPlaying: "{name} · playing",
      sourceAppNotRunning: "{name} (not running)",
      sourceAppNone:
        "No app is playing audio right now. Play something in the app you want, then refresh.",
      sourceAppPending:
        "Until you choose an app, the whole system is translated.",
      refreshApps: "Refresh apps",
      refreshingApps: "Refreshing…",
      appsError: "Could not list the apps playing audio: {error}",
      headphones: "Headphones",
      captionsHint:
        "Keep the original audio. OpenAI translates to text without generating voice and bills by token.",
      headphonesHint: "Where you hear the translation.",
      originalVolume: "Original audio volume",
      originalVolumeHint:
        "How loud the original audio stays under the translation (with Whole system, every app is lowered). It goes back to its volume when the translation stops.",
      appliesNextStart:
        "The incoming translation is running. Changes here apply the next time you start it, except the original audio volume, which applies when you save.",
    },
    outgoing: {
      eyebrow: "Outgoing",
      title: "You → others",
      ariaLabel: "Outgoing (you → others)",
      enabled: "Translate your microphone",
      targetLanguage: "Translate you into",
      microphone: "Microphone",
      virtualCable: "Virtual cable",
      captionsHint:
        "Show the translation on your screen without sending voice to a virtual cable. OpenAI bills by token.",
      virtualCableHint:
        "Playback side of a virtual cable (e.g. CABLE Input). Pick its recording side as the mic in your call or game.",
      virtualCableMissing:
        "No virtual cable found. Install a virtual cable such as VB-CABLE, then refresh the devices.",
      appliesNextStart:
        "The outgoing translation is running. Changes here apply the next time you start it.",
      talkMode: "Send your voice",
      talkModes: {
        voiceDetection: "When you speak",
        pushToTalk: "Push-to-talk",
      },
      talkModeHints: {
        voiceDetection:
          "Voice detection decides when you speak (see Voice detection).",
        pushToTalk:
          "Only while you hold the key, plus about a second after you let go so the phrase gets finished. The outgoing translation must be on: while it is off the key does nothing.",
      },
      pushToTalkKeyHint:
        "Hold it while you speak. While push-to-talk is on, Windows takes this key from every other app, so pick one your game does not use.",
      pushToTalkKeyMissing: "Choose a key to use push-to-talk.",
    },
    voice: {
      eyebrow: "Both directions",
      title: "Voice detection",
      ariaLabel: "Voice detection",
      pauseWhenSilent: "Don't send silence",
      pauseWhenSilentHint:
        "Only speech goes to OpenAI, plus about a second after each phrase so it gets finished. Silence that is not sent is not counted in Usage. Turn it off if the first words of a phrase get lost.",
      autoOff: "Turn off when nobody speaks",
      autoOffHint:
        "Stops a direction after this long without speech, so a translation left on does not keep running.",
      autoOffNever: "Never",
      autoOffMinutes: {
        one: "After {count} minute",
        other: "After {count} minutes",
      },
      appliesNextStart:
        "A translation is running. Changes here apply the next time it starts.",
    },
    hotkeys: {
      eyebrow: "Keyboard",
      title: "Keyboard shortcuts",
      ariaLabel: "Keyboard shortcuts",
      intro:
        "They work while a game or a call has the focus and LiveDub Voice is hidden in the tray. Changes apply when you save.",
      actions: {
        toggleIncoming: "Turn incoming on or off",
        toggleOutgoing: "Turn outgoing on or off",
        toggleBoth: "Turn both on or off",
        pushToTalk: "Push-to-talk key",
        toggleOverlay: "Show or hide the captions overlay",
      },
      none: "None",
      recording: "Press the keys… (Esc to cancel)",
      change: "Change",
      clear: "Clear the shortcut",
      resetDefaults: "Reset to defaults",
      keysHint:
        "Windows takes these keys from every app while LiveDub Voice runs. Letters, numbers and other typing keys need Ctrl, Alt or Win; function keys (F1–F24), Pause, Scroll Lock and Insert also work alone. A modifier on its own or a mouse button cannot be used: map a mouse button to F13–F24 in its software instead.",
      soundCues: "Sound cues",
      soundCuesHint:
        "A short, quiet sound in your headphones when a shortcut turns a translation on (rising) or off (falling).",
      problems: {
        needsModifier:
          "{shortcut} needs Ctrl, Alt or Win: on its own it would stop you typing that key everywhere.",
        unsupportedKey:
          "{shortcut} cannot be a shortcut. Use a letter, number or function key with Ctrl, Alt or Win.",
        conflict: "{shortcut} is already used for “{action}”.",
        unavailable:
          "{shortcut} is not working: another app is using it, or Windows reserves it. Choose another one.",
        typesCharacter:
          "{shortcut} types a character on your keyboard layout (AltGr), so it is not used. Choose another one.",
      },
    },
    window: {
      eyebrow: "Window",
      title: "Closing the window",
      ariaLabel: "Closing the window",
      closeQuitsApp: "Closing the window quits the app",
      closeQuitsAppHint:
        "When off, closing the window hides LiveDub Voice to the system tray (next to the clock) and the translations keep running.",
      quit: "Quit LiveDub Voice",
      quitHint:
        "Stops both translations, gives the apps their volume back and closes the app.",
      quitError: "Could not quit: {error}",
    },
    overlay: {
      eyebrow: "On screen",
      title: "Captions overlay",
      intro:
        "A small window that stays on top of your screen and shows the live captions, so you can read them during a call or a game. Changes here apply at once.",
      enabled: "Show the captions overlay",
      fullscreenHint:
        "It shows over windowed and borderless fullscreen games. It cannot show over a game in exclusive fullscreen: set the game to borderless (or windowed fullscreen).",
      directions: {
        label: "Captions to show",
        incoming: "What others say",
        outgoing: "What you say",
        both: "Both",
      },
      fontSize: "Text size",
      px: "{value} px",
      opacity: "Background",
      unlock: "Unlock to move and resize",
      lock: "Lock in place",
      lockedHint: "Locked: clicks go through the captions to the app below.",
      unlockedHint:
        "Unlocked: drag the captions to move them and drag the corner to resize them. Lock them when they are in place.",
      resetPosition: "Reset position",
    },
    setup: {
      eyebrow: "Setup",
      title: "First-run setup",
      ariaLabel: "First-run setup",
      text: "Go through the welcome steps again: app language, API key, headphones, virtual microphone, privacy and the quick guide.",
      runAgain: "Run setup again",
    },
  },

  /** The first-run setup. Short, second person, no jargon: it is the first thing a user reads. */
  onboarding: {
    stepsLabel: "Setup steps",
    done: "done",
    back: "Back",
    next: "Next",
    finish: "Start using LiveDub Voice",
    skip: "Skip setup",
    skipHint: "You can do all of this later in Settings.",
    openError: "Could not open the browser: {error}",
    steps: {
      welcome: "Welcome",
      apiKey: "OpenAI API key",
      headphones: "Headphones",
      cable: "Virtual mic",
      start: "Privacy and guide",
    },
    welcome: {
      title: "Welcome to LiveDub Voice",
      description: "LiveDub Voice translates your calls and games live.",
      hearOthers: "You hear others in your language",
      beHeard: "Others hear you in theirs",
      time: "Setup takes 2 minutes.",
    },
    apiKey: {
      title: "Your OpenAI API key",
      description:
        "OpenAI does the translation and bills you directly: about {hourly} per hour for each side you turn on.",
      step1: "Sign in to OpenAI and add a payment method.",
      step2: "Create a key and paste it here.",
      open: "Open OpenAI",
      tip: "Set a spending limit in OpenAI to avoid surprises.",
      setLimit: "Set a limit",
    },
    headphones: {
      title: "Headphones",
      description: "You hear the translation of others on your headphones.",
      label: "Your headphones",
      speakers: "With speakers, others hear an echo of the translation.",
      listError: "Could not list your audio devices: {error}",
      saveError: "Could not save your headphones: {error}",
    },
    cable: {
      title: "Virtual microphone",
      description:
        "To be heard translated you need a free virtual microphone (VB-CABLE).",
      searching: "Looking for a virtual microphone…",
      listError: "Could not list your audio devices: {error}",
      ready: "Ready",
      found: "In Discord, Meet or your game, choose {mic} as your microphone.",
      foundUnnamed:
        "In Discord, Meet or your game, choose the virtual cable as your microphone.",
      chooseLabel: "Virtual microphone to use",
      saveError: "Could not choose the virtual microphone: {error}",
      missing: "Not installed",
      install1: "Download VB-CABLE and unzip it.",
      install2:
        "Right-click VBCABLE_Setup_x64.exe, choose Run as administrator, then Install Driver.",
      install3: "Restart your computer if it asks, then press Check again.",
      download: "Get VB-CABLE",
      checkAgain: "Check again",
      checking: "Checking…",
      skip: "Only want to hear others? Skip this step.",
    },
    start: {
      title: "Before you start",
      lightIntro:
        "Your setup is already done. Two quick things before you go on.",
      privacy:
        "Audio goes only to OpenAI. No recordings, no usage data. Tell others you are using a translator.",
    },
  },

  /** How to use LiveDub Voice: the onboarding's last step, and the "How to use" panel on Home. */
  guide: {
    title: "How to use LiveDub Voice",
    incoming: {
      title: "Hear others",
      step1: "Put on your headphones and join your call or game.",
      step2: "On Home, press {button}.",
      step3:
        "The call gets quieter and you hear the translation over it, about 2 seconds behind.",
    },
    outgoing: {
      title: "Be heard",
      step1:
        "In your call or game, choose CABLE Output as your microphone (not your real one).",
      step2: "On Home, press {button}.",
      step3: "Talk normally. Others hear you translated about 2 seconds later.",
    },
    mic: {
      title: "Where to choose the microphone",
      app: "App",
      where: "Where",
      discord: "Discord",
      discordWhere: "User Settings → Voice & Video → Input Device",
      meet: "Google Meet",
      meetWhere: "Settings (gear icon) → Audio → Microphone",
      teams: "Microsoft Teams",
      teamsWhere: "Settings → Devices → Microphone",
      whatsapp: "WhatsApp Web",
      whatsappWhere: "The microphone icon in the browser's address bar",
      games: "Games",
      gamesWhere:
        "Voice chat settings → Input device. None? Make CABLE Output the default microphone in Windows sound settings",
    },
  },

  components: {
    secretField: {
      show: "Show key",
      hide: "Hide key",
    },
  },

  devices: {
    systemDefault: "System default",
    isDefault: "{name} (default)",
    saved: "Saved device",
    unavailable: "Unavailable device",
  },

  micTest: {
    groupLabel: "Microphone test",
    title: "Test microphone",
    start: "Start test",
    stop: "Stop test",
    level: "Microphone level",
    listen: "Listen to myself",
    listenHint:
      "Plays your microphone on your headphones (Incoming → Headphones). Wear headphones to avoid feedback.",
    stopped: "The microphone test stopped: {detail}",
  },

  apiKey: {
    eyebrow: "OpenAI",
    title: "API key",
    ariaLabel: "OpenAI API key",
    intro:
      "Create a key at platform.openai.com → API keys. LiveDub Voice stores it in Windows Credential Manager and only sends it to OpenAI. Voice translation costs about {price} per audio minute for each active direction (≈ {hourly}/hour with both on), billed to your OpenAI account.",
    savedKey: "Saved key: {key}",
    label: "API key",
    replaceLabel: "Replace API key",
    save: "Save and validate",
    checkAgain: "Check again",
    remove: "Remove",
    confirmLabel: "Confirm",
    confirmText:
      "Remove the saved key from this PC? Translation stops working until you add a key again.",
    confirmRemove: "Yes, remove key",
    cancel: "Cancel",
    readError: "Could not read the API key: {error}",
    saveError: "Could not save the key: {error}",
    checkError: "Could not check the key: {error}",
    removeError: "Could not remove the key: {error}",
    pill: {
      loading: "Loading",
      notSet: "Not set",
      checking: "Checking",
      valid: "Valid",
      invalidKey: "Invalid",
      noModelAccess: "No model access",
      rateLimited: "Rate limited",
      offline: "Offline",
      unexpected: "Could not check",
    },
    result: {
      valid:
        "OpenAI accepted the key. This check does not spend credits, so a key with no credits also passes: if translation fails later, check billing on platform.openai.com.",
      invalidKey:
        "OpenAI rejected this key. Check that it was copied completely, or create a new one.",
      noModelAccess:
        "The key works, but this account cannot use gpt-realtime-translate yet. Make sure billing is set up on platform.openai.com and that the key's project has access to the model.",
      rateLimited:
        "OpenAI is rate limiting requests. The key is saved; check again in a minute.",
      offline:
        "Could not reach OpenAI. The key is saved; check your connection and try again.",
      unexpected:
        "OpenAI answered unexpectedly. The key is saved; try again later.",
      unexpectedStatus:
        "OpenAI answered unexpectedly (HTTP {status}). The key is saved; try again later.",
    },
  },

  usage: {
    title: "Usage",
    description:
      "Minutes translated and estimated cost, per session and over time.",
    estimate:
      "Voice is estimated at {price} per audio minute. Text-only captions are estimated from audio and text tokens. This is not your OpenAI bill. See platform.openai.com for actual charges.",
    loadError: "Could not load usage: {error}",
    emptyTitle: "No usage yet",
    emptyText:
      "Once you start translating, the minutes for each direction and their estimated cost show up here. Voice costs about {price} per audio minute. Text-only captions are billed by token.",
    minutes: {
      one: "{count} minute",
      other: "{count} minutes",
    },
    minutesShort: "{minutes} min",
    session: {
      eyebrow: "This session",
      incoming: "Incoming · others → you",
      outgoing: "Outgoing · you → others",
      live: "Live",
      last: "Last session",
      none: "Not started since LiveDub Voice opened.",
      minutes: "Minutes",
      cost: "Estimated cost",
    },
    totals: {
      eyebrow: "Totals",
      title: "Today and this month",
      today: "Today",
      month: "This month",
      incoming: "Incoming",
      outgoing: "Outgoing",
      cost: "Estimated cost",
    },
    history: {
      eyebrow: "History",
      title: "By day",
      caption: "Minutes and estimated cost per day, newest first",
      day: "Day",
      incoming: "Incoming",
      outgoing: "Outgoing",
      cost: "Cost",
    },
    cap: {
      eyebrow: "Budget",
      title: "Spending cap",
      ariaLabel: "Spending cap",
      intro:
        "Stops the translations when the estimated cost reaches a limit, and warns at 80 %. Leave a field empty for no limit.",
      daily: "Daily cap (USD)",
      dailyHint: "Starts over at midnight, your local time.",
      monthly: "Monthly cap (USD)",
      monthlyHint: "Starts over on the 1st of each month.",
      placeholder: "No limit",
      save: "Save cap",
      saving: "Saving…",
      saved: "Spending cap saved.",
      invalid:
        "Enter an amount between 0.01 and 10,000 US dollars, or leave it empty for no limit.",
      loadError: "Could not load the spending cap: {error}",
      saveError: "Could not save the spending cap: {error}",
      openaiBudget: "Set a budget in your OpenAI account",
      openaiHint:
        "This cap only covers LiveDub Voice on this computer, and the cost is estimated. A budget in the OpenAI dashboard is the real safety net.",
      openError: "Could not open the OpenAI dashboard: {error}",
    },
  },

  /** The system tray menu (built by the core in the panel's language). */
  tray: {
    open: "Open LiveDub Voice",
    quit: "Quit LiveDub Voice",
    incoming: "Incoming (others → you)",
    outgoing: "Outgoing (you → others)",
    overlay: "Captions overlay",
    states: {
      idle: "Off",
      connecting: "Connecting…",
      live: "Live",
      reconnecting: "Reconnecting…",
      stopping: "Finishing…",
      error: "Error",
    },
  },

  /** The captions overlay window (and its errors in the panel). */
  overlay: {
    moveHint: "Drag to move",
    lock: "Lock",
    resize: "Drag to resize",
    who: {
      incoming: "Others",
      outgoing: "You",
    },
    sample: {
      incoming: "What others say shows up here, translated.",
      outgoing: "What you say shows up here, translated.",
    },
    loadError: "Could not read the captions overlay settings: {error}",
    saveError: "Could not change the captions overlay: {error}",
  },

  /** The one-off notice the first time the window is closed. */
  closeToTray: {
    title: "LiveDub Voice keeps running",
    text: "Closing the window hides LiveDub Voice to the system tray, next to the clock, and the translations keep running. Click the tray icon to open it again, or right-click it to start or stop a translation or quit.",
    settingHint:
      "To quit when you close the window instead, turn on “Closing the window quits the app” in Settings.",
    hide: "Got it, hide to the tray",
    quit: "Quit LiveDub Voice",
    error: "Could not close the window: {error}",
  },

  /** The spending cap's notices, on Home, Usage and next to Start. */
  cap: {
    period: {
      daily: "daily",
      monthly: "monthly",
    },
    warning:
      "You have used {percent} of your {period} spending cap ({spent} of {limit}).",
    reached:
      "You reached your {period} spending cap ({spent} of {limit}). Translations stay off until you raise the cap or keep going for today.",
    stopped:
      "Translation stopped: you reached your {period} spending cap ({spent} of {limit}).",
    overridden:
      "Over your {period} spending cap ({spent} of {limit}): translating anyway until midnight.",
    startBlocked:
      "Your spending cap is reached. Keep translating for the rest of today?",
    startBlockedLabel: "Spending cap reached",
    continueToday: "Keep going today",
    raise: "Raise the cap",
    cancel: "Cancel",
    continueError: "Could not keep going over the cap: {error}",
  },

  /** Messages for the `code` of an `AppError` from the core. `{detail}` is the core's detail. */
  errors: {
    io: "A file could not be read or written ({detail}).",
    invalid_settings: "The settings are not valid ({detail}).",
    invalid_api_key: "This does not look like an OpenAI API key ({detail}).",
    no_api_key: "No OpenAI API key is set.",
    credential_store:
      "Windows Credential Manager could not handle the key ({detail}).",
    audio: "Audio device error ({detail}).",
    internal: "Something went wrong inside LiveDub Voice ({detail}).",
    openai_auth: "OpenAI rejected the API key.",
    openai_no_model_access:
      "This OpenAI account cannot use the selected translation model.",
    openai_rate_limited: "OpenAI rate limit reached. Try again in a minute.",
    openai_quota:
      "Your OpenAI account has no credits or quota left. Check billing on platform.openai.com.",
    openai_unsupported_language:
      "OpenAI cannot translate into the chosen language. Choose another one in Settings.",
    openai_server: "OpenAI is having trouble ({detail}). Try again later.",
    reconnect_failed:
      "Lost the connection to OpenAI and could not reconnect ({detail}). Check your connection and start again.",
    network: "Could not reach OpenAI ({detail}).",
    openai_protocol: "Unexpected answer from OpenAI ({detail}).",
    openai_api: "OpenAI returned an error ({detail}).",
    translator_closed: "The translation session is closed.",
    no_output_device:
      "No output is chosen for the outgoing translation. Choose the virtual cable in Settings.",
    device_missing: "A device chosen in Settings is not connected ({detail}).",
    source_app_not_running:
      "The app chosen in Settings is not running ({detail}). Open it, or translate the whole system.",
    spending_cap_reached:
      "Your spending cap is reached ({detail}). Raise it on the Usage screen, or keep going for today.",
    hotkey_unavailable:
      "Windows refused the shortcut {detail}: another app may be using it. Choose another one.",
    hotkey_types_character:
      "The shortcut {detail} types a character on your keyboard layout (AltGr). Choose another one.",
  },
} as const;
