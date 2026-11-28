
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const session = require('express-session');
const db = require('./database');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const app = express();
const PORT = 3000;


// アップロードフォルダの設定
const uploadDir = path.join(__dirname, 'public/uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 画像の保存設定
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('JPEG、PNG、WebP画像のみアップロードできます。'));
    }
  }
});



// publicフォルダを公開
app.use(express.static(path.join(__dirname, 'public')));



app.use(express.urlencoded({ extended: false }));

// セッション設定
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-secret-before-deployment',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 1000 * 60 * 60
  }
}));

// HTML表示用の文字変換
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// ログイン確認
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  next();
}

// 新規登録画面
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/register.html');
});

// ログイン画面
app.get('/login', (req, res) => {
  res.sendFile(__dirname + '/public/login.html');
});

// 新規登録処理
app.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password || password.length < 8) {
      return res.status(400).send('入力内容を確認してください。パスワードは8文字以上必要です。');
    }

    const hashedPassword = await bcrypt.hash(password, 12);


await db.query(
  `INSERT INTO users (username, email, password)
   VALUES ($1, $2, $3)`,
  [username, email, hashedPassword]
);

    res.send('<h1>登録成功！</h1><a href="/login">ログインはこちら</a>');

  } catch (error) {
if (error.code === '23505') {
      return res.status(409).send('このメールアドレスは既に登録されています。');
    }

    console.error(error);
    res.status(500).send('登録中にエラーが発生しました。');
  }
});

// ログイン処理
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).send('入力してください。');
    }


const result = await db.query(
  'SELECT * FROM users WHERE email = $1',
  [email]
);

const user = result.rows[0];


    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).send('メールアドレスまたはパスワードが違います。');
    }

    req.session.regenerate((error) => {
      if (error) {
        console.error(error);
        return res.status(500).send('ログインに失敗しました。');
      }

      req.session.userId = user.id;
      req.session.username = user.username;

      req.session.save((error) => {
        if (error) {
          console.error(error);
          return res.status(500).send('ログイン状態を保存できませんでした。');
        }

        res.redirect('/mypage');
      });
    });

  } catch (error) {
    console.error(error);
    res.status(500).send('ログイン中にエラーが発生しました。');
  }
});


// マイページ
app.get('/mypage', requireLogin, async (req, res) => {
const result = await db.query(
  'SELECT username, email, profile_image, bio FROM users WHERE id = $1',
  [req.session.userId]
);

const user = result.rows[0];

  if (!user) {
    return req.session.destroy(() => {
      res.redirect('/login');
    });
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>マイページ</title>

      <style>
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          min-height: 100vh;
          background: #111827;
          color: white;
          font-family: Arial, sans-serif;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
        }

        .container {
          width: 100%;
          max-width: 450px;
          background: #1f2937;
          padding: 35px;
          border-radius: 18px;
          box-shadow: 0 15px 40px rgba(0,0,0,0.4);
        }

        h1 {
          text-align: center;
          margin-bottom: 10px;
        }

        .subtitle {
          text-align: center;
          color: #9ca3af;
          margin-bottom: 35px;
        }

        .profile {
          text-align: center;
          margin-bottom: 30px;
        }

        .avatar {
          width: 80px;
          height: 80px;
          border-radius: 50%;
          background: #374151;
          display: flex;
          justify-content: center;
          align-items: center;
          margin: 0 auto 15px;
          font-size: 35px;
        }

        .info {
          background: #374151;
          padding: 18px;
          border-radius: 10px;
          margin-bottom: 15px;
        }

        .label {
          color: #9ca3af;
          font-size: 13px;
          margin-bottom: 8px;
        }

        .value {
          font-size: 16px;
          overflow-wrap: anywhere;
        }

        .status {
          color: #4ade80;
          text-align: center;
          margin: 25px 0;
        }

        button {
          width: 100%;
          padding: 14px;
          border: none;
          border-radius: 8px;
          background: #ef4444;
          color: white;
          font-size: 16px;
          cursor: pointer;
        }

        button:hover {
          background: #dc2626;
        }
.edit-button {
  display: block;
  text-align: center;
  padding: 14px;
  margin-bottom: 12px;
  background: #2563eb;
  color: white;
  text-decoration: none;
  border-radius: 8px;
}
      </style>
    </head>

    <body>
      <div class="container">
        <h1>MY PAGE</h1>
        <p class="subtitle">アカウントページ</p>

        <div class="profile">
        <div class="avatar">
  ${
    user.profile_image
      ? `<img src="${escapeHtml(user.profile_image)}" alt="プロフィール画像" style="width:80px;height:80px;border-radius:50%;object-fit:cover;">`
      : '👤'
  }
</div>
          <h2>ようこそ、${escapeHtml(user.username)}さん！</h2>
        </div>

        <div class="info">
          <div class="label">ユーザー名</div>
          <div class="value">${escapeHtml(user.username)}</div>
        </div>

        <div class="info">
          <div class="label">メールアドレス</div>
          <div class="value">${escapeHtml(user.email)}</div>
        </div>

                <div class="info">
          <div class="label">自己紹介</div>
          <div class="value" style="white-space: pre-wrap;">${escapeHtml(user.bio || 'まだ自己紹介がありません。')}</div>
        </div>

        <div class="status">
          ● ログイン中
        </div>



<a href="/profile/edit" class="edit-button">
  プロフィール編集
</a>



        <form action="/logout" method="POST">
          <button type="submit">ログアウト</button>
        </form>
      </div>
    </body>
    </html>
  `);
});


// プロフィール編集画面
app.get('/profile/edit', requireLogin, async (req, res) => {
const result = await db.query(
  'SELECT username, email, bio FROM users WHERE id = $1',
  [req.session.userId]
);

const user = result.rows[0];
  if (!user) {
    return res.redirect('/login');
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>プロフィール編集</title>

      <style>
        body {
          margin: 0;
          min-height: 100vh;
          background: #111827;
          color: white;
          font-family: Arial, sans-serif;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
          box-sizing: border-box;
        }

        .container {
          width: 100%;
          max-width: 450px;
          background: #1f2937;
          padding: 35px;
          border-radius: 18px;
        }

        h1 {
          text-align: center;
          margin-bottom: 30px;
        }

        label {
          display: block;
          margin-bottom: 8px;
          color: #9ca3af;
        }

        input {
          width: 100%;
          padding: 13px;
          margin-bottom: 22px;
          box-sizing: border-box;
          border: none;
          border-radius: 8px;
          background: #374151;
          color: white;
          font-size: 16px;
        }

        button, .back {
          display: block;
          width: 100%;
          padding: 14px;
          border: none;
          border-radius: 8px;
          color: white;
          text-align: center;
          text-decoration: none;
          font-size: 16px;
          cursor: pointer;
          box-sizing: border-box;
          margin-top: 12px;
        }

        button {
          background: #2563eb;
        }

        .back {
          background: #4b5563;
        }
      </style>
    </head>

    <body>
      <div class="container">
        <h1>プロフィール編集</h1>

        <form action="/profile" method="POST">
          <label>ユーザー名</label>
          <input
            type="text"
            name="username"
            value="${escapeHtml(user.username)}"
            required
          >

          <label>メールアドレス</label>
                    <input
            type="email"
            name="email"
            value="${escapeHtml(user.email)}"
            required
          >

          <label for="bio">自己紹介</label>
          <textarea
            id="bio"
            name="bio"
            rows="5"
            maxlength="500"
            placeholder="趣味や好きなことなどを書いてみましょう。"
            style="width:100%; padding:13px; margin-bottom:22px; box-sizing:border-box; border:none; border-radius:8px; background:#374151; color:white; font-size:16px; resize:vertical;"
          >${escapeHtml(user.bio || '')}</textarea>

          <button type="submit">変更を保存する</button>
        </form>


<form action="/profile/image" method="POST" enctype="multipart/form-data">
  <label>プロフィール画像</label>
  <p style="color: #ff7777; font-size: 13px;">
  ※アップロードできる画像は2MBまでです。
</p>
  <input
    type="file"
    name="profileImage"
    accept="image/*"
    required
  >
  <button type="submit">画像を変更する</button>
</form>


        <a href="/mypage" class="back">戻る</a>
      </div>
    </body>
    </html>
  `);
});


// プロフィール更新処理

// プロフィール更新処理
app.post('/profile', requireLogin, async (req, res) => {
  try {
    const { username, email } = req.body;

    const bio = typeof req.body.bio === 'string'
      ? req.body.bio.trim()
      : '';

    if (!username || !email || username.trim().length === 0) {
      return res.status(400).send('ユーザー名とメールアドレスを入力してください。');
    }

    if (bio.length > 500) {
      return res.status(400).send('自己紹介は500文字以内で入力してください。');
    }

    const newUsername = username.trim();
    const newEmail = email.trim();

    await db.query(
      `UPDATE users
       SET username = $1, email = $2, bio = $3
       WHERE id = $4`,
      [newUsername, newEmail, bio, req.session.userId]
    );

    // セッション内のユーザー名も更新
    req.session.username = newUsername;

    res.redirect('/mypage');

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).send('このメールアドレスは既に使用されています。');
    }

    console.error(error);
    res.status(500).send('プロフィールの更新に失敗しました。');
  }
});


// プロフィール画像アップロード
app.post('/profile/image', requireLogin, upload.single('profileImage'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send('画像を選択してください。');
    }

    const extension = path.extname(req.file.originalname).toLowerCase();
    const fileName = `user-${req.session.userId}-${Date.now()}${extension}`;

    // Supabase Storageに画像をアップロード
    const { error } = await supabase.storage
      .from('profile-images')
      .upload(fileName, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: true
      });

    if (error) throw error;

    // 公開URLを取得
    const { data } = supabase.storage
      .from('profile-images')
      .getPublicUrl(fileName);

    // データベースを更新
    await db.query(
      'UPDATE users SET profile_image = $1 WHERE id = $2',
      [data.publicUrl, req.session.userId]
    );

    res.redirect('/mypage');

  } catch (error) {
    console.error('画像アップロードエラー:', error);
    res.status(500).send('画像のアップロードに失敗しました。');
  }
});




// ログアウト
app.post('/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
});

// サーバー起動
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${PORT}`);
});


