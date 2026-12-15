-- Village news as a feed (SURESH 15 Dec 2026: "like a news feed ... the preview and the pictures exactly match ... if it's
-- Tamil, put it in Tamil"). Each paper item keeps the article's own headline and opening lines in its own language and
-- the article's own preview picture (shown from the paper's server, like a link preview; never copied here).
-- Pictures with children are left out (Raavanaa rule): the card then shows the paper's name instead.
ALTER TABLE village_news ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE village_news ADD COLUMN IF NOT EXISTS title_orig TEXT NOT NULL DEFAULT '';
ALTER TABLE village_news ADD COLUMN IF NOT EXISTS body_orig TEXT NOT NULL DEFAULT '';

UPDATE village_news n SET image = x.image, title_orig = x.t, body_orig = x.b
FROM (VALUES
  ('https://www.ceylon24.com/2026/10/blog-post_403.html',
   'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhjyZgmeGNdbF8WeyWiMY1EubFVR2OfY5EEfpMdLY1I0n-AmyqInpB4P6DnRA_7eQykecXIG1spON7THw_YnUwJSvqjEPKV3jaNzWFn8HrnkQmh7CTlTxDKP9Y063jT37mm-XcVWpvH_emrgxcUAVxAd4-PnbjEKQO2XR79OtHWFjgPWMi8jyIm3GvW/w1200-h630-p-k-no-nu/293771.jpg',
   'கிளீன் ஸ்ரீலங்கா திட்டத்தின் கீழ் கண்ணகி கிராமத்தில் சிரமதானம்!',
   'கிளீன் ஸ்ரீலங்கா தேசிய வேலைத்திட்டத்தின் கீழ், அம்பாறை மாவட்ட ஆலையடிவேம்பு பிரதேச செயலகப் பிரிவுக்குட்பட்ட கண்ணகி கிராமம் 1 மற்றும் 2 கிராம உத்தியோகத்தர் பிரிவுகளில் சிரமதானப் பணி முன்னெடுக்கப்பட்டது.'),
  ('http://www.maddunews.com/2026/08/blog-post_925.html',
   'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiTezwqP14cR0wFCP8Nm7hrVmSYngUtl3OTTlhKTG_kynAsxYUKMkz8KttoqjyCGFJRe6jlXK7BDKKmcTay6YQ8wlgywiQWgPQHj6krAkvM3rQWRW6EWvZN-VkSnY8VV1XVVxROn_-v7AAGXFaBt02aOPSOvvu0UUazoXspSJRJ-NC9v5XAOPPphkIe/w1200-h630-p-k-no-nu/WhatsApp%20Image%202026-08-19%20at%203.06.33%20PM.jpeg',
   'கிராமிய மட்ட காணிப் பயன்பாட்டுத் திட்டம் தயாரித்தல் தொடர்பில் பங்காளர்களுடன் கலந்துரையாடல்',
   'கண்ணகி கிராமம் கிராம அலுவலர் 01, 02 பிரிவை மையமாகக் கொண்டு நடைபெற்ற இக்கூட்டத்தில், கண்ணகி கிராமத்தின் நீண்டகால காணிப் பயன்பாட்டுப் பிரச்சினைகள் உள்ளிட்ட முக்கிய…'),
  ('https://www.ceylon24.com/2026/07/blog-post_978.html',
   'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjK795197abAuciBBmJ69QvWqiTEbM7uryrHUdmthCsJA-qYrhr_onUZYfZpV98D44tHOumBX9CKVJBoKwZlp7LoTpfo0DQr2TMMYtESURctNNo0_OzA2YMlxRn5wVjUSeNwxSA_MQtSHGKcct0j5NqD0BrKM3eSQQJ5x2HKKndbl-_HeCmE7An9P2u/w1200-h630-p-k-no-nu/153077.jpg',
   'கண்ணகி கிராம மக்களினால் மகஜர் கையளிப்பு',
   'அம்பாரை மாவட்டம் கண்ணகிகிராம மக்களின் காணி, யானை வேலி, குடிநீர் உள்ளிட்ட அடிப்படை பிரச்சினைகளுக்கு நிரந்தர தீர்வை பெற்றுத்தருமாறு மகஜர்களை சம்மந்தப்பட்ட அதிகாரிகளிடம் கையளித்தனர்.'),
  ('https://www.ceylon24.com/2026/05/4.html',
   'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiNa-NMxDlJIqLPXi89J6ueqSEd2zfacGEsqXR9YGcXL3XBYdLHvZiNeBzDAODo8GmX83RsojUYSg8JFrXBGpsSN7vyO7h9JUzzdLyt0smxxF3sM4dJNaV-aTIm80CEATLCRXUak36A1utw7JX2FcZioMrx1cjY9xo3gES907b48cxpABUgKdi1T7xh/w1200-h630-p-k-no-nu/49154.jpg',
   'கண்ணகிகிராமத்தில் மேலும் 4 வீடுகள் திறந்து வைக்கப்பட்டன',
   'மீள்குடியேற்ற அமைச்சினால் ஆலையடிவேம்பு பிரதேசத்திற்குட்பட்ட மிகவும் பின்தங்கிய கண்ணகிகிராமத்தில் வீடுகள் அமைத்து கொடுக்கப்பட்டு திறந்து வைக்கப்பட்டு வருகின்றன.'),
  ('https://www.vettrinews.com/2026/04/blog-post_92.html', '',
   'கண்ணகிகிராமத்தில் திண்மக் கழிவகற்றல் மீள ஆரம்பிப்பது தொடர்பான கலந்துரையாடல்',
   'கண்ணகிகிராமத்தில் நிறுத்தப்பட்டிருந்த திண்மக் கழிவகற்றல் திட்டத்தை மீண்டும் ஆரம்பிப்பது தொடர்பில் பொதுமக்களுடன் கலந்துரையாடல் ஒன்று கண்ணகி வித்தியாலயத்தின் ஒன்றுகூடல் மண்டபத்தில் இடம்பெற்றது.'),
  ('https://www.importmirror.com/2024/07/blog-post_462.html', '',
   'கண்ணகி கிராமத்தின் மாதர் சங்க பாலர் பாடசாலையின் பெயர் பலகை திறந்து வைப்பு',
   'அக்கரைப்பற்று கண்ணகி கிராமத்தில் இயங்கி வரும் மாதர் சங்க பாலர் பாடசாலைக்கு தேவையான பெயர் பலகையையும் கற்றல் உபகரணங்களையும் இணைந்த கரங்கள் அமைப்பு வழங்கி வைத்துள்ளது.')
) AS x(url, image, t, b)
WHERE n.url = x.url;
