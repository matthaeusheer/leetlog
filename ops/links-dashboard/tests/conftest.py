import os

# links.py reads BIND_HOST at import; a documentation address (TEST-NET-1) stands in for the VM.
os.environ["BIND_HOST"] = "192.0.2.10"
