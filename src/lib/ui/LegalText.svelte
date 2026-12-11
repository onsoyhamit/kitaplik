<script lang="ts">
	// 1.x metni, 2.0'ın gerçek veri akışına göre güncellendi. Veri işleme değişirse burası da değişmeli.
	import { CONTACT_EMAIL } from '#lib/legal.ts';
	import { lang } from '#lib/i18n/index.ts';
</script>

<div class="legal">
	{#if lang === 'en'}
		<h3>Privacy Policy</h3>
		<p>
			Kitaplığım is an app for managing your personal library. This section explains which data we process,
			why and how.
		</p>
		<p>
			<b>Data collected:</b> account information (name, e-mail, user ID, account creation date; with Google sign-in
			your Google account name and e-mail), library data (book details, shelves, reading status, loan records and
			people's names, notes), the cover and note photos you upload, and app settings.
		</p>
		<p>
			<b>Where it is stored:</b> your data is stored on Google Firebase (Authentication, Cloud Firestore and Storage),
			tied only to your account.
		</p>
		<p>
			<b>Third parties:</b> for book details and cover searches, the title, author or ISBN is sent to Google Books
			and Open Library. Google reCAPTCHA (Firebase App Check) is used to prevent abuse. A 1000kitap link goes to
			1000kitap.com only when you open it.
		</p>
		<p>
			<b>Stored on your device:</b> session information, theme preference, language, text size and an offline copy
			are kept in your browser's local storage; session data and the offline copy are deleted when you sign out.
		</p>
		<p>
			<b>Deleting your data:</b> Profile → Account and security → Delete my account and all my data. You can take
			a backup first.
		</p>
		<p>
			<b>Your rights:</b> you may access, correct and delete your data. For requests:
			<a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>
		</p>
		<p>The app is not intended for children under 13.</p>
		<h3>Terms of Use</h3>
		<ul>
			<li>The app is for personal use. You are responsible for the security of your account and password.</li>
			<li>You are responsible for the content you add; do not upload content that infringes copyright.</li>
			<li>
				The service is provided "as is"; uninterrupted or error-free operation is not guaranteed. Backups are
				recommended.
			</li>
			<li>Accounts that break the rules may be suspended or closed.</li>
			<li>These terms may be updated from time to time; important changes are announced in the app.</li>
			<li>The app is developed in Türkiye; the laws of the Republic of Türkiye apply.</li>
		</ul>
		<h3>App Permissions</h3>
		<ul>
			<li><b>Camera:</b> to scan an ISBN barcode, only while scanning is open.</li>
			<li><b>Clipboard:</b> to paste a 1000kitap link with "Paste from clipboard".</li>
			<li><b>Files:</b> to upload cover and note photos, and to back up and restore.</li>
			<li><b>Internet:</b> for sign-in, sync and looking up book details.</li>
			<li><b>Local storage / Service Worker:</b> for offline use and new-version notices.</li>
		</ul>
	{:else}
		<h3>Gizlilik Politikası</h3>
		<p>
			Kitaplığım, kişisel kitaplığınızı yönetmeniz için geliştirilmiş bir uygulamadır. Bu bölüm hangi
			verileri, neden ve nasıl işlediğimizi açıklar.
		</p>
		<p>
			<b>Toplanan veriler:</b> hesap bilgileri (adınız, e-posta, kullanıcı kimliği, hesap oluşturma tarihi; Google
			ile girişte Google hesabınızın adı ve e-postası), kitaplık verileri (kitap bilgileri, raflar, okuma durumu,
			ödünç kayıtları ve kişi adları, notlar), yüklediğiniz kapak ve not fotoğrafları ve uygulama ayarları.
		</p>
		<p>
			<b>Nerede saklanır:</b> Verileriniz Google Firebase (Authentication, Cloud Firestore ve Storage) üzerinde,
			yalnızca sizin hesabınıza bağlı olarak saklanır.
		</p>
		<p>
			<b>Üçüncü taraflar:</b> Kitap bilgisi ve kapak aramalarında kitap adı, yazar veya ISBN Google Books ve Open
			Library servislerine gönderilir. Kötüye kullanımı önlemek için Google reCAPTCHA (Firebase App Check) kullanılır.
			1000kitap bağlantısı yalnızca siz açtığınızda 1000kitap.com'a gider.
		</p>
		<p>
			<b>Cihazınızda saklananlar:</b> oturum bilgisi, tema tercihi, yazı boyutu ve çevrimdışı kopya tarayıcınızın
			yerel deposunda tutulur; çıkışta silinir.
		</p>
		<p>
			<b>Verilerinizi silme:</b> Profil → Hesabım ve güvenlik → Hesabımı ve tüm verilerimi sil. Silmeden önce yedek
			alabilirsiniz.
		</p>
		<p>
			<b>Haklarınız:</b> Verilerinize erişme, düzeltme ve silme hakkınız vardır. Talepleriniz için:
			<a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>
		</p>
		<p>Uygulama 13 yaş altı kullanıcılara yönelik değildir.</p>
		<h3>Kullanım Şartları</h3>
		<ul>
			<li>Uygulama kişisel kullanım içindir. Hesabınızın ve şifrenizin güvenliğinden siz sorumlusunuz.</li>
			<li>Eklediğiniz içerikten siz sorumlusunuz; telif hakkı ihlali oluşturacak içerik yüklemeyin.</li>
			<li>
				Hizmet "olduğu gibi" sunulur; kesintisizlik veya hatasızlık garanti edilmez. Yedek almanız önerilir.
			</li>
			<li>Kurallara aykırı kullanımda hesap askıya alınabilir veya kapatılabilir.</li>
			<li>Bu şartlar zaman zaman güncellenebilir; önemli değişiklikler uygulama içinde duyurulur.</li>
			<li>Uygulama Türkiye'de geliştirilmiştir; Türkiye Cumhuriyeti kanunları uygulanır.</li>
		</ul>
		<h3>Uygulama İzinleri</h3>
		<ul>
			<li><b>Kamera:</b> ISBN barkodunu taramak için; yalnızca tarama açtığınızda.</li>
			<li><b>Pano:</b> "Panodan ekle" ile 1000kitap bağlantısını yapıştırmak için.</li>
			<li><b>Dosyalar:</b> kapak ve not fotoğrafı yüklemek, yedek alıp geri yüklemek için.</li>
			<li><b>İnternet:</b> giriş, eşitleme ve kitap bilgisi arama için.</li>
			<li><b>Yerel depolama / Service Worker:</b> çevrimdışı çalışma ve yeni sürüm bildirimi için.</li>
		</ul>
	{/if}
</div>

<style>
	.legal {
		max-height: 320px;
		overflow-y: auto;
		font-size: var(--fs-14);
		color: var(--muted);
		text-align: left;
		overflow-wrap: anywhere;
	}
	h3 {
		font-size: var(--fs-16);
		color: var(--text);
		margin: 10px 0 6px;
	}
	ul {
		padding-left: 18px;
	}
</style>
