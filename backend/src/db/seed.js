// src/db/seed.js — Wipes existing data and seeds comprehensive demo data across PostgreSQL & MongoDB
require('dotenv').config();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('./pool');
const { connectMongo, mongoose } = require('./mongo');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const clean = require('./clean');
const { ensureIllustrations } = require('./illustrations');

async function seed() {
  console.log('🌱 Resetting & seeding CampusKart database with rich demo data...\n');

  // 1. Wipe all existing data from PostgreSQL and MongoDB first
  await clean({ closeConnections: false });

  // 2. Ensure SVG product illustrations exist under uploads/listings/
  ensureIllustrations();

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // ── 3. Users ───────────────────────────────────────────────────────────────
    const adminHash = await bcrypt.hash('Admin@123', 12);
    const studentHash = await bcrypt.hash('Student@123', 12);

    const usersInput = [
      { fullName: 'Admin Campus',   email: 'admin@chitkara.edu.in',        hash: adminHash,   role: 'ADMIN', verified: true,  status: 'ACTIVE',    dept: 'Administration',      course: 'Staff',       year: 'Faculty' },
      { fullName: 'Rahul Sharma',   email: 'rahul.sharma@chitkara.edu.in', hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Computer Science',    course: 'B.E. CSE',    year: '3rd Year' },
      { fullName: 'Priya Patel',    email: 'priya.patel@chitkara.edu.in',  hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Electronics & Comm.', course: 'B.E. ECE',    year: '4th Year' },
      { fullName: 'Ananya Verma',   email: 'ananya.verma@chitkara.edu.in', hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Mechanical Eng.',     course: 'B.E. ME',     year: '2nd Year' },
      { fullName: 'Kabir Mehta',    email: 'kabir.mehta@chitkara.edu.in',  hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Computer Science',    course: 'B.E. CSE AI', year: '2nd Year' },
      { fullName: 'Sneha Kapoor',   email: 'sneha.kapoor@chitkara.edu.in', hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Nursing & Health',    course: 'B.Sc Nursing',year: '3rd Year' },
      { fullName: 'Arjun Nair',     email: 'arjun.nair@chitkara.edu.in',   hash: studentHash, role: 'USER',  verified: true,  status: 'ACTIVE',    dept: 'Hotel Management',    course: 'B.Sc HHA',    year: '3rd Year' },
      { fullName: 'Rohan Das',      email: 'rohan.das@chitkara.edu.in',    hash: studentHash, role: 'USER',  verified: false, status: 'ACTIVE',    dept: 'Civil Engineering',   course: 'B.E. Civil',  year: '1st Year' },
      { fullName: 'Vikram Singh',   email: 'vikram.singh@chitkara.edu.in', hash: studentHash, role: 'USER',  verified: true,  status: 'SUSPENDED', dept: 'Computer Science',    course: 'B.E. CSE',    year: '4th Year' },
    ];

    const u = {};
    for (const usr of usersInput) {
      const res = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role, verified, status, department, course, study_year)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, full_name, email`,
        [usr.fullName, usr.email, usr.hash, usr.role, usr.verified, usr.status, usr.dept, usr.course, usr.year]
      );
      u[usr.email] = res.rows[0];
    }
    const admin = u['admin@chitkara.edu.in'];
    const rahul = u['rahul.sharma@chitkara.edu.in'];
    const priya = u['priya.patel@chitkara.edu.in'];
    const ananya = u['ananya.verma@chitkara.edu.in'];
    const kabir = u['kabir.mehta@chitkara.edu.in'];
    const sneha = u['sneha.kapoor@chitkara.edu.in'];
    const arjun = u['arjun.nair@chitkara.edu.in'];
    const rohan = u['rohan.das@chitkara.edu.in'];
    const vikram = u['vikram.singh@chitkara.edu.in'];

    console.log(`   ✓ Created ${usersInput.length} users (Admin, 6 verified students, 1 unverified, 1 suspended)`);

    // Verification token for unverified student Rohan
    const sampleTokenHash = crypto.createHash('sha256').update('demo-verify-token-rohan').digest('hex');
    await client.query(
      `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '24 hours')`,
      [rohan.id, sampleTokenHash]
    );

    // ── 4. Fetch Categories ────────────────────────────────────────────────────
    const catRows = await client.query('SELECT id, name FROM categories ORDER BY display_order ASC');
    const cat = {};
    catRows.rows.forEach(r => { cat[r.name] = r.id; });

    const cElec   = cat['Electronics and project components'];
    const cBooks  = cat['Books and study materials'];
    const cCloth  = cat['Clothing and university merchandise'];
    const cEng    = cat['Engineering equipment'];
    const cMed    = cat['Medical and nursing equipment'];
    const cHotel  = cat['Hotel management and culinary equipment'];
    const cSports = cat['Sports and fitness equipment'];
    const cOther  = cat['Other student essentials'];

    // ── 5. Listings & Listing Images ───────────────────────────────────────────
    const listingsData = [
      {
        key: 'arduino',
        seller: rahul.id,
        category: cElec,
        title: 'Arduino Uno R3 Starter Kit with USB Cable',
        description: 'Original Arduino Uno R3 board with USB-B cable and 16x2 LCD display module. Used for 1 semester IoT lab. Tested and working 100%. Pickup near Turing Block.',
        condition: 'LIKE_NEW',
        type: 'SELL',
        qtyTotal: 2,
        qtyAvail: 1,
        qtyRes: 1, // 1 reserved by Kabir's ACCEPTED request
        price: 450.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/arduino-uno.svg', '/uploads/listings/breadboard.svg'],
      },
      {
        key: 'multimeter',
        seller: priya.id,
        category: cElec,
        title: 'Digital Multimeter DT830D with Probes',
        description: 'Compact digital multimeter for voltage, current, and resistance checks in ECE & BEE labs. Free to borrow for lab practicals or mini-projects!',
        condition: 'GOOD',
        type: 'LEND',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 0.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/multimeter.svg'],
      },
      {
        key: 'cycle',
        seller: kabir.id,
        category: cOther,
        title: 'Hero Sprint 24T Campus Cycle',
        description: 'Sturdy single-speed campus bicycle with front basket and number lock. Great for commuting between hostels and academic blocks. Monthly rental.',
        condition: 'GOOD',
        type: 'RENT',
        qtyTotal: 1,
        qtyAvail: 0,
        qtyRes: 1, // Reserved by Ananya's ACCEPTED rental request
        price: 350.00,
        basis: 'PER_MONTH',
        status: 'UNAVAILABLE',
        images: ['/uploads/listings/campus-cycle.svg'],
      },
      {
        key: 'os_book',
        seller: rahul.id,
        category: cBooks,
        title: 'Operating System Concepts — Silberschatz (10th Ed)',
        description: 'Clean textbook with zero torn pages. Free to borrow for up to 3 weeks for mid-term or placement OS revision.',
        condition: 'GOOD',
        type: 'LEND',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 0.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/os-textbook.svg'],
      },
      {
        key: 'grewal_math',
        seller: priya.id,
        category: cBooks,
        title: 'Higher Engineering Mathematics — B.S. Grewal (44th Ed)',
        description: 'Essential textbook for 1st & 2nd year B.E. engineering mathematics. Barely used, clean pages. Have 2 copies (selling extra one with roommate).',
        condition: 'LIKE_NEW',
        type: 'SELL',
        qtyTotal: 2,
        qtyAvail: 1,
        qtyRes: 1, // 1 reserved by Rahul's ACCEPTED request
        price: 380.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/math-textbook.svg'],
      },
      {
        key: 'calc',
        seller: priya.id,
        category: cElec,
        title: 'Casio FX-991EX ClassWiz Scientific Calculator',
        description: 'Non-programmable university exam approved scientific calculator. Available for daily rental during sessional and end-semester exams.',
        condition: 'LIKE_NEW',
        type: 'RENT',
        qtyTotal: 2,
        qtyAvail: 2,
        qtyRes: 0,
        price: 30.00,
        basis: 'PER_DAY',
        status: 'AVAILABLE',
        images: ['/uploads/listings/calculator.svg'],
      },
      {
        key: 'drafter',
        seller: ananya.id,
        category: cEng,
        title: 'Omega Mini Drafter & Engineering Drawing Set',
        description: 'Complete mini drafter with metal clamp, compass box, French curves, and canvas carry bag. Ideal for Engineering Graphics lab.',
        condition: 'GOOD',
        type: 'SELL',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 280.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/drafter.svg'],
      },
      {
        key: 'labcoat',
        seller: sneha.id,
        category: cMed,
        title: 'White Cotton Lab Coat (Size M) + Safety Goggles',
        description: 'Freshly laundered 100% cotton lab apron with two deep pockets and splash-proof goggles. Available for weekly lab rental.',
        condition: 'NEW',
        type: 'RENT',
        qtyTotal: 2,
        qtyAvail: 2,
        qtyRes: 0,
        price: 80.00,
        basis: 'PER_WEEK',
        status: 'AVAILABLE',
        images: ['/uploads/listings/lab-coat.svg'],
      },
      {
        key: 'stethoscope',
        seller: sneha.id,
        category: cMed,
        title: '3M Littmann Classic III Stethoscope (Burgundy)',
        description: 'Gently used clinical stethoscope with dual-sided chestpiece and extra ear tips in original box.',
        condition: 'LIKE_NEW',
        type: 'SELL',
        qtyTotal: 0,
        qtyAvail: 0,
        qtyRes: 0,
        price: 2800.00,
        basis: 'NONE',
        status: 'COMPLETED', // Sold to Priya in completed exchange
        images: ['/uploads/listings/stethoscope.svg'],
      },
      {
        key: 'breadboard',
        seller: rahul.id,
        category: cElec,
        title: 'Solderless Breadboard & 65-Piece Jumper Wire Kit',
        description: '830-point solderless breadboard with male-to-male & male-to-female jumper bundle. Free to borrow for mini-projects.',
        condition: 'GOOD',
        type: 'LEND',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 0.00,
        basis: 'NONE',
        status: 'AVAILABLE', // Returned after completed lend exchange!
        images: ['/uploads/listings/breadboard.svg'],
      },
      {
        key: 'badminton',
        seller: kabir.id,
        category: cSports,
        title: 'Yonex Astrox Smash Badminton Racket + Shuttle Tube',
        description: 'Lightweight graphite racket strung at 24 lbs with fresh grip and 6 feather shuttles. Selling because I upgraded.',
        condition: 'LIKE_NEW',
        type: 'SELL',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 950.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/badminton.svg'],
      },
      {
        key: 'chefkit',
        seller: arjun.id,
        category: cHotel,
        title: 'Culinary Chef Coat, Hat & Knife Roll Bag',
        description: 'Complete B.Sc HHA kitchen practical kit (chef coat Size L, toque, apron, and padded tool roll). Weekly rental.',
        condition: 'GOOD',
        type: 'RENT',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 150.00,
        basis: 'PER_WEEK',
        status: 'AVAILABLE',
        images: ['/uploads/listings/chef-kit.svg'],
      },
      {
        key: 'hoodie',
        seller: ananya.id,
        category: cCloth,
        title: 'Chitkara University Winter Hoodie (Size L)',
        description: 'Warm fleece campus hoodie in crimson red, worn only twice. Clean and washed.',
        condition: 'LIKE_NEW',
        type: 'SELL',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 550.00,
        basis: 'NONE',
        status: 'AVAILABLE',
        images: ['/uploads/listings/hoodie.svg'],
      },
      {
        key: 'removed_item',
        seller: vikram.id,
        category: cOther,
        title: 'VIP Concert Passes (Scalped Tickets)',
        description: 'Selling off-campus concert VIP passes for double price.',
        condition: 'NEW',
        type: 'SELL',
        qtyTotal: 1,
        qtyAvail: 1,
        qtyRes: 0,
        price: 3000.00,
        basis: 'NONE',
        status: 'REMOVED',
        images: [],
      },
    ];

    const l = {};
    for (const item of listingsData) {
      const primaryImg = item.images[0] || null;
      const res = await client.query(
        `INSERT INTO listings
         (seller_id, category_id, title, description, item_condition, transaction_type,
          qty_total, qty_available, qty_reserved, price, price_basis, image_url, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          item.seller, item.category, item.title, item.description,
          item.condition, item.type, item.qtyTotal, item.qtyAvail, item.qtyRes,
          item.price, item.basis, primaryImg, item.status
        ]
      );
      l[item.key] = res.rows[0];

      for (let i = 0; i < item.images.length; i++) {
        const url = item.images[i];
        await client.query(
          `INSERT INTO listing_images (listing_id, image_url, storage_key, is_primary, display_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [res.rows[0].id, url, pathKey(url), i === 0, i]
        );
      }
    }
    console.log(`   ✓ Created ${listingsData.length} listings (SELL, RENT, LEND, COMPLETED, UNAVAILABLE, REMOVED) + images`);

    // ── 6. Item Requests & Exchange Confirmations ──────────────────────────────
    const now = Date.now();
    const hours = (h) => new Date(now + h * 3600 * 1000);

    // Req 1: ACCEPTED (SELL) — Kabir buying Arduino from Rahul; Rahul already confirmed handover!
    const req1 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, accepted_at, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'ACCEPTED', $5, $6, $7) RETURNING *`,
      [l.arduino.id, kabir.id, rahul.id, 'Hi Rahul, can we meet near Turing Block library at 4 PM today?', hours(-5), hours(67), hours(-6)]
    )).rows[0];

    await client.query(
      `INSERT INTO exchange_confirmations (request_id, confirmed_by, confirmation_type, confirmed_at)
       VALUES ($1, $2, 'SALE_COMPLETED', $3)`,
      [req1.id, rahul.id, hours(-1)]
    );

    // Req 2: ACCEPTED (RENT) — Ananya renting Cycle from Kabir
    const req2 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, accepted_at, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'ACCEPTED', $5, $6, $7) RETURNING *`,
      [l.cycle.id, ananya.id, kabir.id, 'Need the cycle for this month. Can pick up near Hostel Gate 2!', hours(-10), hours(62), hours(-12)]
    )).rows[0];

    // Req 3: ACCEPTED (SELL) — Rahul buying B.S. Grewal Math textbook from Priya
    const req3 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, accepted_at, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'ACCEPTED', $5, $6, $7) RETURNING *`,
      [l.grewal_math.id, rahul.id, priya.id, 'Hi Priya! Is the textbook available near Central Cafeteria at 1 PM?', hours(-3), hours(69), hours(-4)]
    )).rows[0];

    // Req 4: COMPLETED (SELL) — Priya bought Stethoscope from Sneha (both confirmed!)
    const req4 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, accepted_at, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, 1, $4, 'COMPLETED', $5, $6, $7, $8) RETURNING *`,
      [l.stethoscope.id, priya.id, sneha.id, 'Buying this for my sister starting B.Sc Nursing. Can pay via UPI.', hours(-72), hours(-10), hours(-75), hours(-48)]
    )).rows[0];

    await client.query(
      `INSERT INTO exchange_confirmations (request_id, confirmed_by, confirmation_type, confirmed_at)
       VALUES ($1, $2, 'SALE_COMPLETED', $4), ($1, $3, 'SALE_COMPLETED', $5)`,
      [req4.id, sneha.id, priya.id, hours(-49), hours(-48)]
    );

    // Req 5: COMPLETED (LEND) — Kabir borrowed & returned Breadboard kit from Rahul (both confirmed!)
    const req5 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, accepted_at, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, 1, $4, 'COMPLETED', $5, $6, $7, $8) RETURNING *`,
      [l.breadboard.id, kabir.id, rahul.id, 'Borrowing for our weekend embedded systems lab demo!', hours(-120), hours(-48), hours(-124), hours(-24)]
    )).rows[0];

    await client.query(
      `INSERT INTO exchange_confirmations (request_id, confirmed_by, confirmation_type, confirmed_at)
       VALUES ($1, $2, 'ITEM_RETURNED', $4), ($1, $3, 'ITEM_RETURNED', $5)`,
      [req5.id, kabir.id, rahul.id, hours(-25), hours(-24)]
    );

    // Req 6: PENDING — Rahul wants to rent Casio Calculator from Priya
    const req6 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'PENDING', $5, $6) RETURNING *`,
      [l.calc.id, rahul.id, priya.id, 'Need this for my Digital Electronics exam on Tuesday!', hours(60), hours(-2)]
    )).rows[0];

    // Req 7: PENDING — Sneha wants to borrow OS Concepts book from Rahul
    const req7 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'PENDING', $5, $6) RETURNING *`,
      [l.os_book.id, sneha.id, rahul.id, "Hi! I'd like to inspect this in person and borrow for 2 weeks.", hours(54), hours(-1)]
    )).rows[0];

    // Req 8: DECLINED — Kabir asked Ananya for Mini Drafter
    const req8 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, declined_at, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'DECLINED', $5, $6, $7) RETURNING *`,
      [l.drafter.id, kabir.id, ananya.id, 'Can you do ₹180 for the drafter set?', hours(-30), hours(40), hours(-36)]
    )).rows[0];

    // Req 9: CANCELLED — Rahul cancelled Chef Kit request
    const req9 = (await client.query(
      `INSERT INTO item_requests (listing_id, buyer_id, seller_id, quantity, note, status, expires_at, created_at)
       VALUES ($1, $2, $3, 1, $4, 'CANCELLED', $5, $6) RETURNING *`,
      [l.chefkit.id, rahul.id, arjun.id, 'Checking availability for my roommate in HM.', hours(36), hours(-18)]
    )).rows[0];

    console.log('   ✓ Created 9 item requests (ACCEPTED, COMPLETED, PENDING, DECLINED, CANCELLED) + exchange confirmations');

    // ── 7. Notifications ───────────────────────────────────────────────────────
    const notificationsData = [
      [rahul.id, 'REQUEST_RECEIVED',    'New Exchange Request',      'Sneha Kapoor has requested "Operating System Concepts — Silberschatz (10th Ed)" (Qty: 1)', 'REQUEST', req7.id, false, hours(-1)],
      [rahul.id, 'REQUEST_ACCEPTED',    'Request Accepted',          'Your request for "Higher Engineering Mathematics — B.S. Grewal (44th Ed)" has been accepted. You can now chat to coordinate pickup!', 'REQUEST', req3.id, false, hours(-3)],
      [rahul.id, 'EXCHANGE_COMPLETED',  'Exchange Completed',        'Your lend exchange of "Solderless Breadboard & 65-Piece Jumper Wire Kit" with Kabir Mehta is complete!', 'REQUEST', req5.id, true, hours(-24)],
      [priya.id, 'REQUEST_RECEIVED',    'New Exchange Request',      'Rahul Sharma has requested "Casio FX-991EX ClassWiz Scientific Calculator" (Qty: 1)', 'REQUEST', req6.id, false, hours(-2)],
      [priya.id, 'EXCHANGE_COMPLETED',  'Exchange Completed',        'Your purchase of "3M Littmann Classic III Stethoscope (Burgundy)" is marked complete!', 'REQUEST', req4.id, true, hours(-48)],
      [kabir.id, 'REQUEST_ACCEPTED',    'Request Accepted',          'Your request for "Arduino Uno R3 Starter Kit with USB Cable" has been accepted by Rahul Sharma!', 'REQUEST', req1.id, false, hours(-5)],
      [kabir.id, 'REQUEST_DECLINED',    'Request Declined',          'Your request for "Omega Mini Drafter & Engineering Drawing Set" could not be fulfilled.', 'REQUEST', req8.id, false, hours(-30)],
      [ananya.id,'REQUEST_ACCEPTED',    'Request Accepted',          'Your rental request for "Hero Sprint 24T Campus Cycle" has been accepted by Kabir Mehta!', 'REQUEST', req2.id, false, hours(-10)],
      [vikram.id,'LISTING_REMOVED',     'Listing Removed by Admin',  'Your listing "VIP Concert Passes (Scalped Tickets)" was removed for violating CampusKart guidelines.', 'LISTING', l.removed_item.id, false, hours(-15)],
      [vikram.id,'ACCOUNT_SUSPENDED',   'Account Suspended',         'Your CampusKart account has been suspended due to policy violations.', 'USER', vikram.id, false, hours(-14)],
    ];

    for (const n of notificationsData) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, reference_type, reference_id, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        n
      );
    }
    console.log(`   ✓ Created ${notificationsData.length} notifications (read & unread)`);

    // ── 8. Blocked Users ───────────────────────────────────────────────────────
    await client.query(
      `INSERT INTO blocked_users (blocker_id, blocked_user_id)
       VALUES ($1, $2)`,
      [priya.id, vikram.id]
    );
    console.log('   ✓ Created blocked user record (Priya blocked Vikram)');

    // ── 9. Reports ─────────────────────────────────────────────────────────────
    const rep1 = (await client.query(
      `INSERT INTO reports (reporter_id, reported_user_id, listing_id, reason, description, status, created_at)
       VALUES ($1, $2, $3, 'PROHIBITED_ITEM', 'External event tickets sold above face value are not permitted on campus.', 'PENDING', $4)
       RETURNING id`,
      [rahul.id, vikram.id, l.removed_item.id, hours(-16)]
    )).rows[0];

    await client.query(
      `INSERT INTO reports (reporter_id, reported_user_id, listing_id, reason, description, status, admin_notes, created_at)
       VALUES ($1, $2, NULL, 'SPAM', 'Repeatedly messaging students to join off-campus ticket reseller groups.', 'UNDER_REVIEW', 'Checking recent chat reports before finalizing.', $3)`,
      [priya.id, vikram.id, hours(-15)]
    );

    const rep3 = (await client.query(
      `INSERT INTO reports (reporter_id, reported_user_id, listing_id, reason, description, status, admin_notes, reviewed_by, reviewed_at, created_at)
       VALUES ($1, $2, $3, 'FAKE_OR_MISLEADING', 'Listing claims official passes without proof of purchase.', 'RESOLVED', 'Removed listing and suspended seller account.', $4, $5, $6)
       RETURNING id`,
      [ananya.id, vikram.id, l.removed_item.id, admin.id, hours(-14), hours(-17)]
    )).rows[0];
    console.log('   ✓ Created 3 moderation reports (PENDING, UNDER_REVIEW, RESOLVED)');

    // ── 10. Audit Logs ─────────────────────────────────────────────────────────
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, reason, created_at)
       VALUES
       ($1, 'REMOVE_LISTING', 'LISTING', $2, 'Prohibited external ticket reselling', $5),
       ($1, 'SUSPEND_USER',   'USER',    $3, 'Repeated spam & prohibited listings', $6),
       ($1, 'RESOLVE_REPORT', 'REPORT',  $4, 'Listing removed and seller suspended', $7)`,
      [admin.id, String(l.removed_item.id), String(vikram.id), String(rep3.id), hours(-15), hours(-14), hours(-14)]
    );
    console.log('   ✓ Created 3 admin audit log entries');

    await client.query('COMMIT');

    // ── 11. MongoDB Conversations & Messages ───────────────────────────────────
    await connectMongo();
    if (mongoose.connection.readyState === 1) {
      const threads = [
        {
          req: req1,
          listing: l.arduino,
          buyer: kabir,
          seller: rahul,
          messages: [
            { sender: kabir,  body: 'Hey Rahul! Thanks for accepting my request for the Arduino Uno R3 kit.', at: hours(-4.8) },
            { sender: rahul,  body: 'No problem! The USB cable and 16x2 LCD module are packed together in the box.', at: hours(-4.5) },
            { sender: kabir,  body: 'Awesome. Can we meet near Turing Block Central Library at 4:00 PM today?', at: hours(-4.2) },
            { sender: rahul,  body: 'Works for me! I will be near the ground floor reading area wearing a navy hoodie.', at: hours(-3.9) },
            { sender: kabir,  body: 'Great, see you at 4! Bringing ₹450 via UPI.', at: hours(-1.2) },
          ],
        },
        {
          req: req2,
          listing: l.cycle,
          buyer: ananya,
          seller: kabir,
          messages: [
            { sender: ananya, body: 'Hi Kabir, thanks for accepting the monthly rental for the Hero Sprint cycle!', at: hours(-9.5) },
            { sender: kabir,  body: 'Sure! Both tires were pumped yesterday and the number lock code is 4820.', at: hours(-9.0) },
            { sender: ananya, body: 'Perfect, can I pick it up from Hostel Gate 2 after my 5 PM lecture?', at: hours(-8.5) },
            { sender: kabir,  body: 'Yes! Text me when you reach Gate 2 and I will bring the cycle down.', at: hours(-8.0) },
          ],
        },
        {
          req: req3,
          listing: l.grewal_math,
          buyer: rahul,
          seller: priya,
          messages: [
            { sender: rahul,  body: 'Hi Priya, is this the 44th edition of B.S. Grewal?', at: hours(-2.8) },
            { sender: priya,  body: 'Yes, 44th edition! Almost brand new, no pen markings inside.', at: hours(-2.5) },
            { sender: rahul,  body: 'Awesome, can we meet at Central Cafeteria around 1:15 PM during lunch break?', at: hours(-2.2) },
            { sender: priya,  body: 'Sounds good! See you at the cafeteria entrance.', at: hours(-2.0) },
          ],
        },
        {
          req: req4,
          listing: l.stethoscope,
          buyer: priya,
          seller: sneha,
          messages: [
            { sender: priya,  body: 'Hi Sneha! Thank you for accepting my request for the Littmann stethoscope.', at: hours(-71) },
            { sender: sneha,  body: 'You are welcome! It comes with the original box and spare ear tips.', at: hours(-70) },
            { sender: priya,  body: 'Can we meet outside the Nursing & Health Sciences block tomorrow at 11 AM?', at: hours(-68) },
            { sender: sneha,  body: 'Yes, 11 AM works! Handed it over smoothly.', at: hours(-49.5) },
            { sender: priya,  body: 'Just confirmed the exchange on CampusKart. Thank you!', at: hours(-48.2) },
          ],
        },
        {
          req: req5,
          listing: l.breadboard,
          buyer: kabir,
          seller: rahul,
          messages: [
            { sender: kabir,  body: 'Hey Rahul, thanks for lending the breadboard and jumper wire kit!', at: hours(-118) },
            { sender: rahul,  body: 'Anytime! Return it once your Monday IoT lab presentation is done.', at: hours(-116) },
            { sender: kabir,  body: 'Demo went great! Dropping it back at Turing Block reception at 3 PM.', at: hours(-26) },
            { sender: rahul,  body: 'Got it back with all wires intact. Marked return confirmed!', at: hours(-24.1) },
          ],
        },
      ];

      let msgCount = 0;
      for (const t of threads) {
        const lastMsg = t.messages[t.messages.length - 1];
        await Conversation.create({
          requestId: Number(t.req.id),
          listingId: Number(t.listing.id),
          listingTitle: t.listing.title,
          buyerId: Number(t.buyer.id),
          buyerName: t.buyer.full_name,
          sellerId: Number(t.seller.id),
          sellerName: t.seller.full_name,
          lastMessage: lastMsg.body,
          lastMessageAt: lastMsg.at,
          createdAt: t.messages[0].at,
        });

        await Message.insertMany(
          t.messages.map(m => ({
            requestId: Number(t.req.id),
            senderId: Number(m.sender.id),
            senderName: m.sender.full_name,
            body: m.body,
            createdAt: m.at,
          }))
        );
        msgCount += t.messages.length;
      }
      console.log(`   ✓ Created ${threads.length} MongoDB conversations and ${msgCount} chat messages`);
    } else {
      console.warn('   ⚠️  MongoDB not connected; skipped MongoDB chat seeding');
    }

    console.log(`
✅ Database wiped and seeded successfully!

Demo Credentials:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Role                 Email                           Password     Notes
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Admin                admin@chitkara.edu.in           Admin@123    Full Admin Panel
Student (Showcase)   rahul.sharma@chitkara.edu.in    Student@123  Seller, Buyer, Chats, Pending & Completed
Student (Showcase)   priya.patel@chitkara.edu.in     Student@123  Seller, Buyer, Chats, Blocked User, Completed
Student              ananya.verma@chitkara.edu.in    Student@123  Active Rental & Chats
Student              kabir.mehta@chitkara.edu.in     Student@123  Cycle Rental, Arduino Request, Chats
Student              sneha.kapoor@chitkara.edu.in    Student@123  Medical Listings & Completed Sale
Student              arjun.nair@chitkara.edu.in      Student@123  Culinary Equipment Rental
Unverified           rohan.das@chitkara.edu.in       Student@123  Unverified Demo Account
Suspended            vikram.singh@chitkara.edu.in    Student@123  Suspended by Admin
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  } finally {
    client.release();
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
    await pool.end();
  }
}

function pathKey(url) {
  return url.replace(/^\/uploads\//, '');
}

seed();
