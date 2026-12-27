---
title: "Images and video"
description: "Chapter 21, lesson 3 of System Design: From Zero to Advanced."
chapter: 21
lesson: 3
---

# Images and video

{{where}}

## Images

### Image formats { #s19 data-t=967 }

Images first. Choosing the format matters a lot. JPEG is the classic for photos, supported everywhere. PNG is lossless, perfect for logos and screenshots with sharp edges, but often much larger for photos. Modern formats compress far better.

<div class="slide"><table><thead><tr><th scope="col">Format</th><th scope="col">Good for</th><th scope="col">Size vs JPEG (same quality, roughly)</th></tr></thead><tbody><tr><td>JPEG</td><td>Photos; universal support</td><td>Baseline</td></tr><tr><td>PNG</td><td>Logos, screenshots, transparency (lossless)</td><td>Often much larger for photos</td></tr><tr><td>WebP</td><td>Photos and graphics, transparency</td><td>~25-35% smaller</td></tr><tr><td>AVIF</td><td>Photos, best compression</td><td>~40-50% smaller; slower to encode</td></tr><tr><td>SVG</td><td>Icons and simple drawings (vector)</td><td>Tiny; sharp at any size</td></tr></tbody></table></div>

WebP is typically around a quarter to a third smaller than JPEG at similar quality, and AVIF often around 40 to 50% smaller, though slower to encode. Exact savings depend on the image. And SVG describes shapes rather than pixels, so icons stay tiny and sharp at any size.

A CDN or image service can choose the best format each browser supports automatically.

### Serving the right size { #s20 data-t=1023 }

Even more important than format is size. A phone camera photo might be 4,000 by 3,000 pixels, four and a half megabytes. But in a chat bubble, it is displayed 300 pixels wide. On a high-density phone screen, which has three device pixels per display point, that means 900 real pixels.

<div class="slide sums"><p class="soft">Original photo: 4000 × 3000 px, 4.5 MB</p><p>Displayed in a chat bubble 300 px wide on a phone (×3 density = 900 px)</p><p>Resized to 900 px wide + WebP ≈ 90 KB → 50× smaller</p><p class="key">1 million views/day: 4.5 TB vs 90 GB of transfer per day</p><p class="key">Faster for users, cheaper for us, kinder to mobile data plans</p></div>

Resized to 900 pixels wide, and saved as WebP, it is about 90 kilobytes: 50 times smaller. With a million views a day, that is the difference between four and a half terabytes and 90 gigabytes of transfer daily. Faster for users, much cheaper for us, and kinder to people’s mobile data plans.

Browsers help too: the srcset attribute lets a page offer several sizes, and the browser picks the right one.

### On-the-fly image resizing { #s21 data-t=1082 }

Instead of generating every size in advance, many systems resize on the fly. The app requests photo 82 at width 900, in an automatic format. The CDN’s cache key includes the photo, the width, and the chosen format.

<figure markdown="span">![Resizing images when needed. The app asks the CDN for photo 82 with a width of 900. If the CDN has that size, it answers. Only on a miss does a resize service load the original, resize it, convert it, and remove extra data. Only one master of each image is stored.](../../assets/fig/21-21.webp){ width=1280 height=156 loading=lazy }</figure>

Only on a cache miss does the request reach a resize service, which reads the single original, resizes it, converts it, strips private metadata like GPS location, and returns it for the CDN to cache. Allow only a fixed set of widths, so attackers can’t request a million different sizes and overload the resizer. Services like Cloudinary and imgix, and many CDNs, offer this ready-made.

### Loading images smartly { #s22 data-t=1136 }

How images load matters as much as their size. Lazy loading fetches only images about to scroll into view, so a long chat history doesn’t download hundreds of photos at once. Placeholders, such as a tiny blurred preview or the image’s dominant color, appear instantly while the real image loads.

<div class="slide"><ol><li>Lazy loading: only load images about to scroll into view</li><li>Placeholders: a tiny blurred preview or dominant color first</li><li>Reserve space (width/height) so the page doesn’t jump</li><li>Prioritize the main image above the fold</li></ol></div>

Reserve the image’s space in the layout, so text doesn’t jump when the picture arrives, which is frustrating for users. And give priority to the main image that is visible immediately. These are small details that make an app feel fast.

## Video fundamentals

### Video in five words { #s23 data-t=1179 }

Now video. Five words explain most of it. Resolution is the number of pixels per frame, like 1,920 by 1,080, called 1080p. Frame rate is pictures per second; 30 is common. A codec, short for coder-decoder, is the method used to compress and decompress the frames. H.264 plays almost everywhere.

<div class="slide"><table><thead><tr><th scope="col">Term</th><th scope="col">Meaning</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Resolution</td><td>Pixels per frame</td><td>1920×1080 (1080p), 1280×720</td></tr><tr><td>Frame rate</td><td>Pictures per second</td><td>30 fps (this book)</td></tr><tr><td>Codec</td><td>How frames are compressed and decompressed</td><td>H.264 (this book), H.265/HEVC, VP9, AV1</td></tr><tr><td>Bitrate</td><td>Data per second after compression</td><td>1080p lesson ≈ 2-5 Mbit/s</td></tr><tr><td>Container</td><td>The file wrapping video + audio + subtitles</td><td>+mp4, .ts segments, .webm</td></tr></tbody></table></div>

Newer codecs, like H.265, VP9, and AV1, compress better, at the cost of more computing to encode, and less universal support. Bitrate is the amount of data per second after compression, for example 2 to 5 megabits per second for a 1080p lesson.

And the [container](../../glossary.md#container){.term} is the file format wrapping the video, audio, and subtitles together, like MP4.

### Why compression is everything { #s24 data-t=1241 }

Why is compression so important? Raw 1080p video is 1,920 by 1,080 pixels, three bytes each, 30 times a second: about 187 megabytes per second, or one and a half gigabits per second. No home internet connection could carry that. H.264 at 3 megabits per second is about 500 times smaller.

<div class="slide sums"><p class="soft">Raw 1080p video: 1920 × 1080 px × 3 bytes × 30 fps</p><p>= 186.6 MB per second ≈ 1.5 Gbit/s</p><p>H.264 at 3 Mbit/s → about 500× smaller</p><p class="key">How: most of each frame repeats the previous one → store only the changes</p><p class="soft">Keyframes (complete pictures) every ~2 s let players start and switch quality</p></div>

The main trick: most of each frame repeats the previous one, so the codec stores mostly the changes, and the motion of blocks of pixels, rather than whole pictures. Complete pictures, called keyframes, appear regularly, say every two seconds. Players can only start playing, or switch quality, at a keyframe, which matters a lot for streaming, as we’ll see.

### Uploading huge files reliably { #s25 data-t=1299 }

Before any processing, the master file must arrive. Uploading 4 gigabytes in one request is fragile: one network hiccup, and it starts over. So large uploads are split into parts, here 400 parts of 10 megabytes. The upload API returns an upload ID and a pre-signed URL for each part, and the laptop uploads them, several in parallel.

<figure markdown="span">![A large upload that can continue. The creator’s laptop starts an upload of 4 GB in 400 parts of 10 MB. The upload API gives an address for each part. Parts 1 to 250 go straight to object storage. Then the Wi-Fi fails. After that, the laptop continues with parts 251 to 400. At the end, the storage joins the parts.](../../assets/fig/21-25.webp){ width=1280 height=444 loading=lazy }</figure>

The Wi-Fi drops at part 251. No problem: the laptop resumes with the missing parts only. When all parts are uploaded, it tells the API to complete the upload, storage joins the parts into one file, and an event starts the pipeline. [Object storage](../../glossary.md#object-storage){.term} services support this as multipart upload; protocols like tus offer the same for browsers.

## The video pipeline

### From upload to playable video { #s26 data-t=1358 }

Here is the video pipeline. A creator uploads a large master file, perhaps 4 gigabytes, directly to object storage, using resumable uploads, so a dropped connection resumes instead of starting over, with pre-signed URLs from [Chapter 16](../ch16/index.md). The upload triggers an event, and a job goes onto a queue.

<figure markdown="span">![From upload to CDN. A creator uploads a master file of 4 GB to raw storage. An event puts jobs into a queue. Many transcoders work on pieces at the same time. A packager cuts the results into short segments. These go to media storage, and from there to the CDN.](../../assets/fig/21-26.webp){ width=1280 height=493 loading=lazy }</figure>

Transcoders convert the master into several versions, called renditions, at different resolutions and bitrates. To go faster, the video is split into chunks of a few seconds, transcoded in parallel on many workers, and joined again: a ten-minute video can be ready in about a minute.

A packager cuts each rendition into small segments, a few seconds each, and writes manifest files listing them. Everything lands in media storage, the origin for the CDN. This is the pipes and filters pattern from [Chapter 15](../ch15/index.md), with queues and retries from [Chapter 9](../ch09/index.md) between the steps.

### An encoding ladder { #s27 data-t=1429 }

The set of renditions is called an encoding ladder. Here is a typical one: 1080p at 5,000 kilobits per second for fast Wi-Fi and big screens, and 720p at 2,800, enough for most laptops and phones. 480p at 1,400 for average mobile connections, 360p at 800 for weak networks, and even an audio-only version.

<div class="slide wide"><table><thead><tr><th scope="col">Rendition</th><th scope="col">Resolution</th><th scope="col">Video bitrate</th><th scope="col">For</th></tr></thead><tbody><tr><td>1080p</td><td>1920×1080</td><td>5,000 kbit/s</td><td>Fast Wi-Fi, big screens</td></tr><tr><td>720p</td><td>1280×720</td><td>2,800 kbit/s</td><td>Most laptops and phones</td></tr><tr><td>480p</td><td>854×480</td><td>1,400 kbit/s</td><td>Average mobile</td></tr><tr><td>360p</td><td>640×360</td><td>800 kbit/s</td><td>Weak mobile networks</td></tr><tr><td>Audio only</td><td></td><td>64-128 kbit/s</td><td>Very poor networks</td></tr></tbody></table></div>

Smart platforms tune the ladder per video, called per-title encoding: a lecture with a static slide needs far fewer bits than a football match with fast motion. Netflix popularized this approach.

### Audio, subtitles, and accessibility { #s28 data-t=1477 }

Video is more than pictures. Audio can be packaged as separate renditions, at different bitrates and in several languages. Subtitles and captions are small text files, usually WebVTT on the web, and SRT files are common too. They are tiny, easily cached, and also make videos searchable.

<div class="slide"><table><thead><tr><th scope="col">Track</th><th scope="col">Format</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Audio renditions</td><td>AAC 64 / 128 kbit/s</td><td>Separate from video; several languages possible</td></tr><tr><td>Subtitles / captions</td><td>WebVTT (.vtt), SRT</td><td>Text, tiny, cacheable; also helps search</td></tr><tr><td>Audio description</td><td>Extra audio track</td><td>Narrates visuals for blind and low-vision viewers</td></tr><tr><td>Transcripts</td><td>Plain text / HTML</td><td>Searchable, readable without video</td></tr></tbody></table></div>

Audio description adds narration of on-screen visuals for blind and low-vision viewers, and transcripts let anyone read the content without playing the video. Accessibility is not an extra; in many countries it is a legal requirement for education and public services, and it helps every learner.

### Quick check

{{ask 21/3}}
