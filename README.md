# System Design: From Zero to Advanced (the interactive book)

This folder is the whole book. GitHub builds it and puts it online for free.

## Put it online

1. On github.com, make a new **public** repository called `system-design-book`. Do not add any files to it.
2. Open a terminal in this folder and run:

   ```
   git init -b main
   git add .
   git commit -m "First version of the book"
   git remote add origin https://github.com/guysnove/system-design-book.git
   git push -u origin main
   ```

3. On the repository page, open **Settings**, then **Pages**. Under **Source**, choose **GitHub Actions**.
4. Open the **Actions** tab. If the first run failed, it is because step 3 was not done yet: open it and choose **Re-run all jobs**.
5. When it is green, the book is at **https://guysnove.github.io/system-design-book/**

After that, every change you push is published by itself.

If you choose another repository name, change the first lines of `mkdocs.yml` to match.

## See it on your own computer first (optional)

You need Python.

```
pip install -r requirements.txt
mkdocs serve
```

Then open http://127.0.0.1:8000/system-design-book/ in your browser.

## Change the book

| To change | Edit |
| --- | --- |
| The text of a chapter | `docs/chapters/ch01.md` to `ch30.md` |
| The YouTube links | `data/videos.yml` |
| The quiz questions | `data/quizzes.yml` |
| The ideas, their meanings and their links | `data/ideas.yml` |
| The simulations | `docs/assets/js/sims.js` |
| The map of the messaging app | `docs/assets/js/map.js` |
| The colors and fonts | `docs/assets/css/book.css` |

In the chapter files, `{{simulation}}` and `{{quiz}}` mark where those parts appear.

## Good to know

- The videos are not in this folder, because GitHub does not accept files over 100 MB. Put them on YouTube and add the links.
- The book is built with MkDocs and Material for MkDocs. The Material team will stop updating it in May 2027 and suggests a newer tool called Zensical. A published book keeps working after that date.
