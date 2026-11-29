# Recall Studio
Register a browser-local profile with an email address and phone number. Choose a selectable-text PDF to practise or take an exam, then review missed answers and score history. Profiles and scores are specific to a browser. Contact details are hashed locally. This version does not provide verified accounts, cloud sync or OCR.

The reader recognises the included USS 101 set, numbered MCQs with an inline answer or final numbered key, and definition sentences in English notes. Unresolved MCQs are skipped or reported. It does not use an external AI service.

## Local development
Install Node 22.13+ and Python 3. From this folder run `npm install`, `npm run build`, then `npm start`. Open http://localhost:8000.

## Vercel
Import the GitHub repository and choose `recall-studio` as the Root Directory. The project configuration builds the PDF reader and sample into `dist`.
