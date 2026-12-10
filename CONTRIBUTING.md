# Contributing to MoldStudio

Thank you for helping improve a free tool for makers.

## Report issues

Use the repository's issue templates. Provide OS/version, MoldStudio commit, reproducible steps and expected/actual results. Attach only models or artwork that you have permission to share. Do not include private file paths, personal data or proprietary designs in public reports.

## Development

The project maintainer currently develops directly on the `main` branch. Discuss proposed changes in an issue before submitting code. The source redistribution license is pending; please do not assume public repository access grants a general license or accept third-party code without checking its terms.

Run:
```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
```

On Linux with Xvfb installed, run `xvfb-run -a python app.py --smoke`. Keep geometry tests separate from manual/physical acceptance. Preserve input models, reject invalid solid computations, and label approximate or experimental outputs clearly.

## Conduct

Keep discussion respectful, constructive and focused on reproducible problems. Do not share confidential information or copyrighted assets without permission.
