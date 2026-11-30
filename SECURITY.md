# Security policy

## Supported versions

LiveDub Voice is a small project: only the latest release gets security fixes. Update by running the newest installer from the [Releases page](https://github.com/FatuKING/livedub-voice/releases/latest); it keeps your settings and API key.

| Version                 | Supported |
| ----------------------- | --------- |
| Latest release (0.1.x)  | Yes       |
| Older releases          | No        |
| Pre-releases (`-beta`…) | No        |

## Reporting a vulnerability

**Please don't report security issues in public issues, pull requests or discussions.**

Report them privately through GitHub: on the repository's [Security tab](https://github.com/FatuKING/livedub-voice/security), choose **Report a vulnerability** (GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)). Only you and the maintainer can see the report.

Please include:

- What the issue is and what an attacker could do with it.
- Steps to reproduce, or a proof of concept.
- The LiveDub Voice version and Windows version.

Never include a real OpenAI API key (yours or anyone else's) in the report. If you think a key has leaked, revoke it at [platform.openai.com/api-keys](https://platform.openai.com/api-keys).

You can expect an acknowledgement within a week. Once a fix is released, the advisory is published with credit to you, unless you prefer to stay anonymous.

## Scope

In scope, for example:

- The OpenAI API key leaving Windows Credential Manager other than to authenticate with OpenAI (in logs, files, the panel or network traffic).
- Audio, transcripts or other data sent anywhere other than OpenAI.
- The installer, the update path or the release workflow letting someone run or ship code they shouldn't.
- The panel or the captions overlay running untrusted content, or calling core commands it shouldn't.

Out of scope:

- Vulnerabilities in OpenAI's service, Windows, WebView2 or a virtual audio cable driver: report those to their vendors.
- The SmartScreen warning: the installer is not code-signed yet, which is documented.
- Attacks that need someone who already controls your Windows account (they can read Credential Manager directly).
