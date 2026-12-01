# Watchroom

Watch a YouTube video in a focused local webpage. This is a static browser app, not a Minecraft add-on.

## Run it

1. Open `index.html` in a browser, or serve this folder with any static web server.
2. Paste a full YouTube link, such as `https://www.youtube.com/watch?v=dQw4w9WgXcQ`.
3. Select **Load video**.

For a local server, run `python3 -m http.server 8000` in this folder and open `http://localhost:8000`.

The player uses YouTube's official privacy-enhanced embed. Videos whose owners disable embedding cannot be played here; the page cannot bypass that restriction.