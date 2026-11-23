"""LeetLog Links: one page with every leetlog console."""

from flask import Flask, render_template

from links import TILES

app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html", tiles=TILES)


@app.get("/health")
def health():
    """Liveness check for the Docker healthcheck."""
    return {"status": "healthy"}
