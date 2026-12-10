# Know Your Candidates: MLA voter chatbot

## Run
    pip install -r requirements.txt
    export ANTHROPIC_API_KEY=your_key      # Windows PowerShell: $env:ANTHROPIC_API_KEY="your_key"
    python app.py                          # open http://localhost:5000

The key is from the Claude Console; API use is billed.

## The data is FICTIONAL. Replace it before real use.
1. Candidates: fill `candidates.csv` from the affidavits (Form 26) at https://affidavit.eci.gov.in.
   Put the affidavit link in `source_url`. Add past work and promises only with a source you can show.
2. Map: get your state's assembly constituency GeoJSON (for example from DataMeet,
   https://github.com/datameet/maps, and check its licence and attribution). Then set
   `BOUNDARIES_FILE=yourfile.geojson` and `AC_NAME_KEY=<name property in that file>`.
   Constituency names in the CSV must match the map.

## Before going public
- Location needs HTTPS anywhere other than localhost.
- The built-in chat limit (10 per minute per IP) is basic. Use a production server instead of `python app.py`.
- Check current Election Commission rules, including restrictions in the 48 hours before polling.
- MyNeta (ADR) data has its own terms; they forbid automated scraping without written consent.
