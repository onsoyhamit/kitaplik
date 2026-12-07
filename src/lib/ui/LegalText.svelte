<script lang="ts">
	// 1.x metni, 2.0'ın gerçek veri akışına göre güncellendi. Veri işleme değişirse burası da değişmeli.
	import { CONTACT_EMAIL } from '#lib/legal.ts';
</script>

<div class="legal">
	<h3>Gizlilik Politikası</h3>
	<p>
		Kitaplığım, kişisel kitaplığınızı yönetmeniz için geliştirilmiş bir uygulamadır. Bu bölüm hangi verileri,
		neden ve nasıl işlediğimizi açıklar.
	</p>
	<p>
		<b>Toplanan veriler:</b> hesap bilgileri (adınız, e-posta, kullanıcı kimliği, hesap oluşturma tarihi; Google
		ile girişte Google hesabınızın adı ve e-postası), kitaplık verileri (kitap bilgileri, raflar, okuma durumu,
		ödünç kayıtları ve kişi adları, notlar), yüklediğiniz kapak ve not fotoğrafları ve uygulama ayarları.
	</p>
	<p>
		<b>Nerede saklanır:</b> Verileriniz Google Firebase (Authentication, Cloud Firestore ve Storage) üzerinde, yalnızca
		sizin hesabınıza bağlı olarak saklanır.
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
