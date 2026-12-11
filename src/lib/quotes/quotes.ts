// Günün sözü: uygulamanın içindeki liste (internetsiz çalışır). Yalnız telif süresi dolmuş yazarlar ve
// atasözleri; çeviriler bize ait. Vitrin bu dosyayı açılıştan sonra indirir.
export interface Quote {
	tr: string;
	en: string;
	by: string;
	/** Yazar adı İngilizcede farklıysa */
	byEn?: string;
}

const q = (tr: string, en: string, by: string, byEn?: string): Quote => ({ tr, en, by, byEn });
const proverb = (tr: string, en: string) => q(tr, en, 'Türk atasözü', 'Turkish proverb');

export const QUOTES: readonly Quote[] = [
	q(
		'Bazı kitaplar tadılmalı, bazıları yutulmalı, pek azı da çiğnenip sindirilmelidir.',
		'Some books are to be tasted, others to be swallowed, and some few to be chewed and digested.',
		'Francis Bacon'
	),
	q(
		'Bütün iyi kitapları okumak, geçmiş yüzyılların en seçkin insanlarıyla sohbet etmek gibidir.',
		'The reading of all good books is like a conversation with the finest minds of past centuries.',
		'Descartes'
	),
	q(
		'Bizi uzak diyarlara götürmede kitap gibi bir gemi yoktur.',
		'There is no frigate like a book to take us lands away.',
		'Emily Dickinson'
	),
	q(
		'Kütüphanende bir de bahçen varsa, hiçbir eksiğimiz kalmaz.',
		'If you have a garden in your library, we shall want for nothing.',
		'Cicero',
		'Cicero'
	),
	q('Kütüphanem bana yeterince büyük bir dükalıktı.', 'My library was dukedom large enough.', 'Shakespeare'),
	q(
		'Bir kitap, içimizdeki donmuş denizi kıran balta olmalıdır.',
		'A book must be the axe for the frozen sea within us.',
		'Franz Kafka'
	),
	q(
		'Okumak insanı doldurur, konuşmak hazır kılar, yazmak ise kesinleştirir.',
		'Reading maketh a full man; conference a ready man; and writing an exact man.',
		'Francis Bacon'
	),
	q(
		'Nice insan, hayatında yeni bir dönemi bir kitabı okumakla başlatmıştır.',
		'How many a man has dated a new era in his life from the reading of a book.',
		'Henry David Thoreau'
	),
	q(
		'Kitaplar, yazıldıkları özen ve ağırbaşlılıkla okunmalıdır.',
		'Books must be read as deliberately and reservedly as they were written.',
		'Henry David Thoreau'
	),
	q(
		'İyi bir kitap, usta bir ruhun değerli can damarıdır.',
		'A good book is the precious life-blood of a master spirit.',
		'John Milton'
	),
	q('Kitaplar büsbütün ölü şeyler değildir.', 'Books are not absolutely dead things.', 'John Milton'),
	q(
		'Kitaplar iyi kullanılırsa en iyi şeylerdir; kötüye kullanılırsa en kötülerden.',
		'Books are the best of things, well used; abused, among the worst.',
		'Ralph Waldo Emerson'
	),
	q(
		'Yaratıcı yazarlık olduğu gibi yaratıcı okurluk da vardır.',
		'There is then creative reading as well as creative writing.',
		'Ralph Waldo Emerson'
	),
	q(
		'Bütün kitaplar ikiye ayrılır: bir saatlik kitaplar ve her zamanın kitapları.',
		'All books are divisible into two classes: the books of the hour, and the books of all time.',
		'John Ruskin'
	),
	q(
		'İyi bir romandan zevk almayan kişi, katlanılmaz derecede sıkıcı olmalı.',
		'The person who has not pleasure in a good novel must be intolerably stupid.',
		'Jane Austen'
	),
	q(
		'İnsan canı neyi çekiyorsa onu okumalı; görev diye okuduğu ona pek yaramaz.',
		'A man ought to read just as inclination leads him; for what he reads as a task will do him little good.',
		'Samuel Johnson'
	),
	q(
		'Emeksiz yazılan, çoğunlukla zevksiz okunur.',
		'What is written without effort is in general read without pleasure.',
		'Samuel Johnson'
	),
	q(
		'Bir kitabı nasıl okumalı sorusuna verilecek tek öğüt, öğüt dinlememektir.',
		'The only advice about reading is to take no advice.',
		'Virginia Woolf'
	),
	q(
		'İsterseniz kütüphanelerinizi kilitleyin; zihnimin özgürlüğüne vurabileceğiniz bir kilit yok.',
		'Lock up your libraries if you like; but there is no lock that you can set upon the freedom of my mind.',
		'Virginia Woolf'
	),
	q(
		'İyi bir zihne sahip olmak yetmez; asıl mesele onu iyi kullanmaktır.',
		'It is not enough to have a good mind; the main thing is to use it well.',
		'Descartes'
	),
	q(
		'Bütün insanlar doğaları gereği bilmek ister.',
		'All men by nature desire to know.',
		'Aristoteles',
		'Aristotle'
	),
	q(
		'Sorgulanmamış hayat yaşanmaya değmez.',
		'The unexamined life is not worth living.',
		'Sokrates',
		'Socrates'
	),
	q(
		'Düşünmeden öğrenmek boşuna emektir; öğrenmeden düşünmek tehlikelidir.',
		'Learning without thought is labour lost; thought without learning is perilous.',
		'Konfüçyüs',
		'Confucius'
	),
	q(
		'Bildiğini bildiğini, bilmediğini bilmediğini kabul etmek: işte bilgi budur.',
		'To know what you know and what you do not know: this is knowledge.',
		'Konfüçyüs',
		'Confucius'
	),
	q(
		'Bin millik yolculuk tek bir adımla başlar.',
		'A journey of a thousand miles begins with a single step.',
		'Lao Tzu'
	),
	q('İnsanlar öğretirken öğrenir.', 'While we teach, we learn.', 'Seneca'),
	q('Her yerde olan, hiçbir yerde değildir.', 'To be everywhere is to be nowhere.', 'Seneca'),
	q(
		'Ruh, düşüncelerinin rengine boyanır.',
		'The soul is dyed by the colour of its thoughts.',
		'Marcus Aurelius'
	),
	q(
		'İnsanın bildiğini sandığı şeyi öğrenmeye başlaması imkânsızdır.',
		'It is impossible to begin to learn that which one thinks one already knows.',
		'Epiktetos',
		'Epictetus'
	),
	q('Bilmeye cesaret et.', 'Dare to know.', 'Horatius', 'Horace'),
	q('Başlamak, işin yarısını bitirmektir.', 'He who has begun has half done.', 'Horatius', 'Horace'),
	q('Damlayan su taşı oyar.', 'Dripping water hollows out stone.', 'Ovidius', 'Ovid'),
	q(
		'Bu uğraşlar gençliği besler, yaşlılığı şenlendirir.',
		'These studies nourish youth and delight old age.',
		'Cicero'
	),
	q('Bilginin kendisi güçtür.', 'Knowledge itself is power.', 'Francis Bacon'),
	q('Az bilgi tehlikeli bir şeydir.', 'A little learning is a dangerous thing.', 'Alexander Pope'),
	q('Küçük darbeler koca meşeleri devirir.', 'Little strokes fell great oaks.', 'Benjamin Franklin'),
	q(
		'Yazılanlar içinde yalnız kanıyla yazılanı severim.',
		'Of all that is written, I love only what a person has written with his own blood.',
		'Friedrich Nietzsche'
	),
	q(
		'Okumak, kendi kafan yerine başkasının kafasıyla düşünmektir.',
		'Reading is thinking with someone else’s head instead of one’s own.',
		'Arthur Schopenhauer'
	),
	q(
		'Başkalarının sözünü, kendimi daha iyi anlatmak için aktarırım.',
		'I do not speak the minds of others except to speak my own mind better.',
		'Montaigne'
	),
	q(
		'İlim ilim bilmektir, ilim kendin bilmektir.',
		'Knowledge is to know knowledge; knowledge is to know yourself.',
		'Yunus Emre'
	),
	q(
		'Hayatta en hakiki mürşit ilimdir, fendir.',
		'The truest guide in life is science.',
		'Mustafa Kemal Atatürk'
	),
	proverb('Damlaya damlaya göl olur.', 'Drop by drop, a lake is formed.'),
	proverb('Bin bilsen de bir bilene danış.', 'Even if you know a thousand things, ask one who knows.'),
	proverb('Ağaç yaşken eğilir.', 'A tree bends while it is young.')
];

/** Cihazın yerel gününe göre sıradaki söz: gece yarısı değişir. */
export function quoteOfDay(date: Date): Quote {
	const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
	return QUOTES[day % QUOTES.length];
}
