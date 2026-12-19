-- SUKAntin: data awal katalog (4 kantin, 21 menu)

insert into public.stalls (id, name, category, tagline, rating, queue, estimate, color, image, emoji, hours) values
  ('A', 'Kantin A', 'Nasi & mi', 'Makanan rumahan favorit', 5, 5, 18, '#D9470F', '/images/stall-nasi.jpg', '🍛', '07.00–16.00'),
  ('B', 'Kantin B', 'Aneka minuman', 'Segarkan harimu', 4.8, 3, 10, '#457845', '/images/stall-drinks.jpg', '🧋', '08.00–17.00'),
  ('C', 'Kantin C', 'Bakso, mi ayam & soto', 'Hangat dan mengenyangkan', null, 5, 20, '#A86A35', '/images/stall-soup.jpg', '🍜', '07.00–16.00'),
  ('D', 'Kantin D', 'Aneka camilan', 'Teman istirahatmu', null, 3, 12, '#8056A3', '/images/stall-snacks.jpg', '🥟', '09.00–17.00')
on conflict (id) do update set name = excluded.name, category = excluded.category, tagline = excluded.tagline, rating = excluded.rating, queue = excluded.queue, estimate = excluded.estimate, color = excluded.color, image = excluded.image, emoji = excluded.emoji, hours = excluded.hours;

insert into public.menu_items (id, stall, name, description, price, prep_minutes, available, emoji, image, type, popular) values
  ('A01', 'A', 'Nasi Goreng Spesial', 'Nasi goreng dengan telur, ayam suwir, dan sayuran segar.', 15000, 10, true, '🍳', '/images/stall-nasi.jpg', 'makanan', true),
  ('A02', 'A', 'Nasi Ayam Geprek', 'Ayam goreng dengan sambal pedas khas.', 12000, 5, true, '🍗', '/images/hero-geprek.jpg', 'makanan', true),
  ('A03', 'A', 'Mie Goreng', 'Mie kuning dengan bumbu khas dan sayuran.', 10000, 8, true, '🍜', '/images/stall-nasi.jpg', 'makanan', false),
  ('A04', 'A', 'Mie Rebus', 'Mie kuah hangat dengan telur dan sayuran.', 10000, 7, true, '🥣', '/images/stall-nasi.jpg', 'makanan', false),
  ('A05', 'A', 'Magelangan', 'Nasi goreng dan mie dalam satu porsi.', 15000, 9, true, '🍛', '/images/stall-nasi.jpg', 'makanan', false),
  ('A06', 'A', 'Capcay Sayur', 'Tumis aneka sayuran dengan saus gurih.', 13000, 8, true, '🥦', '/images/stall-nasi.jpg', 'makanan', false),
  ('A07', 'A', 'Es Teh Manis', 'Teh manis segar dan dingin.', 5000, 3, true, '🧋', '/images/stall-drinks.jpg', 'minuman', true),
  ('B01', 'B', 'Es Teh Manis', 'Teh manis segar dan dingin.', 5000, 3, true, '🧋', '/images/stall-drinks.jpg', 'minuman', true),
  ('B02', 'B', 'Es Jeruk', 'Perasan jeruk segar dengan es.', 7000, 4, true, '🍊', '/images/stall-drinks.jpg', 'minuman', false),
  ('B03', 'B', 'Es Kopi Susu', 'Kopi susu dingin yang lembut.', 10000, 5, true, '☕', '/images/stall-drinks.jpg', 'minuman', true),
  ('B04', 'B', 'Es Cokelat', 'Susu cokelat dingin yang creamy.', 8000, 4, true, '🍫', '/images/stall-drinks.jpg', 'minuman', false),
  ('C01', 'C', 'Bakso Biasa', 'Bakso sapi dengan kuah gurih dan mie.', 13000, 5, false, '🍲', '/images/stall-soup.jpg', 'makanan', false),
  ('C02', 'C', 'Bakso Jumbo', 'Bakso sapi ukuran jumbo dengan kuah gurih.', 17000, 8, true, '🍲', '/images/stall-soup.jpg', 'makanan', true),
  ('C03', 'C', 'Mie Ayam Biasa', 'Mie dengan ayam berbumbu dan sawi.', 12000, 7, true, '🍜', '/images/stall-soup.jpg', 'makanan', false),
  ('C04', 'C', 'Mie Ayam Jumbo', 'Mie ayam dengan topping dalam porsi lebih besar.', 16000, 9, true, '🍜', '/images/stall-soup.jpg', 'makanan', false),
  ('C05', 'C', 'Soto Ayam', 'Soto ayam dengan kuah gurih dan sayuran.', 15000, 8, true, '🥘', '/images/stall-soup.jpg', 'makanan', false),
  ('D01', 'D', 'Risol', 'Risol renyah dengan isian gurih.', 5000, 4, true, '🥟', '/images/stall-snacks.jpg', 'camilan', true),
  ('D02', 'D', 'Martabak Telur', 'Martabak telur hangat dan gurih.', 12000, 8, true, '🥙', '/images/stall-snacks.jpg', 'camilan', false),
  ('D03', 'D', 'Tahu Goreng', 'Tahu goreng renyah, enak dicocol sambal.', 5000, 4, true, '🧆', '/images/stall-snacks.jpg', 'camilan', false),
  ('D04', 'D', 'Tempe Goreng', 'Tempe goreng hangat dengan tepung berbumbu.', 5000, 4, true, '🟫', '/images/stall-snacks.jpg', 'camilan', false),
  ('D05', 'D', 'Pisang Goreng', 'Pisang goreng manis dan renyah.', 6000, 5, true, '🍌', '/images/stall-snacks.jpg', 'camilan', false)
on conflict (id) do update set stall = excluded.stall, name = excluded.name, description = excluded.description, price = excluded.price, prep_minutes = excluded.prep_minutes, available = excluded.available, emoji = excluded.emoji, image = excluded.image, type = excluded.type, popular = excluded.popular;
