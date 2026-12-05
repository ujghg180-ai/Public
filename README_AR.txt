APP FORGE AI v0.4.0
====================

WHAT'S NEW
- Optional Gemini AI generation through a secure Cloudflare Worker.
- AI project generation returns a structured list of files.
- AI refinement sends the current project files and the requested change.
- Local template generation still works without an AI server.
- File editor, web preview, ZIP export, and local project storage.
- Includes the Worker backend in /worker.

IMPORTANT SETUP
1. Deploy the Worker in the /worker folder.
2. Add GEMINI_API_KEY as a Cloudflare Secret (never commit it).
3. Set ALLOWED_ORIGIN to https://ujghg180-ai.github.io
4. Deploy the Worker and copy its workers.dev URL.
5. Open APP FORGE AI, paste the Worker URL, save, then test connection.
6. Enter app name and requirements, then choose AI generation.

LIMITATIONS
- AI generation depends on a valid API key, provider availability, account eligibility, and any applicable usage/billing limits.
- This app does not execute generated code on its server.
- Web preview is for projects with index.html.
- Expo projects are source code; APK/IPA binaries are not included.
- iOS signing and distribution require Apple's development/build setup.
- Generated code must be reviewed and tested before production use.

GITHUB PAGES
Upload the six root files to your Public folder. The worker folder is deployed separately to Cloudflare; GitHub Pages does not run server-side Worker code.
