# Vita Gratia MoldStudio

Sürüm: 0.1.0 — yerel çalışan silikon kalıp kutusu tasarım prototipi.

## Windows kurulumu

Python 3.11 veya 3.12 (python.org, Windows installer, Add Python to PATH) kurulu olmalıdır. `start-windows.bat` dosyasına çift tıklayın. İlk kurulumda NumPy ve trimesh paketleri internetten indirilir. Sonraki çalıştırmalarda internet gerekmez. Uygulama STL dosyalarını dış bir sunucuya göndermez.

Alternatif kurulum (PowerShell veya CMD):

```powershell
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

Linux: `python3 -m venv .venv`, `.venv/bin/python -m pip install -r requirements.txt`, `.venv/bin/python app.py`. Tkinter işletim sistemi paketi gerekebilir (ör. python3-tk).

## Kullanım

1. Kapalı ve tutarlı yönlendirilmiş bir STL seçin. Z ekseni yukarı olmalıdır; STL ölçüleri mm varsayılır, gerekirse ölçek girin.
2. Yuvarlak (`round`) veya dikdörtgen (`rect`) kutu seçin. Yan silikon payı, duvar, taban, üst/alt boşluk ve karışım yoğunluğunu ayarlayın.
3. Hesapla ile ölçüleri, yaklaşık silikon hacmini/ağırlığını ve şematik üst görünüşü inceleyin.
4. STL dışa aktar ile yeni bir klasöre kaydedin. `mold-box.stl` basılacak açık üstlü kutudur; `master-positioned.stl` ise konumlandırılmış ana modeldir, kutuyla birleştirilmiş değildir. `report.json` hesapları içerir. `preview.scad` isteğe bağlı ücretsiz OpenSCAD ile açıldığında iki parçanın 3D yerleşimini gösterir.
5. Kutu için dilimleyicide sızdırmazlık, baskı toleransı ve duvar ayarlarını kontrol edin. Ana modeli fiziksel olarak sabitleyin. Alt boşluk sıfırdan büyükse model desteği/askısı gereklidir. Silikon üreticisinin karışım ve yoğunluk talimatlarını kullanın.

### Komut satırı

```powershell
.venv\Scripts\python.exe moldstudio.py examples\sample-master.stl --shape rect --clearance 10 --wall 3 --floor 3 --bottom-gap 0 --top-gap 10 --output output
.venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Geometri ve sınırlar

- Dikdörtgen kutu model sınırlarına göre; yuvarlak kutu merkezden en uzak model köşesine göre hesaplanır. 128 kenarlı çember yaklaşımı asgari yan boşluk ve duvar kalınlığını korur.
- Silikon tahmini: iç kutu hacmi eksi ana modelin katı hacmi. Kapalı erişilemez boşluklar, destekler ve taşma bu tahminde hesaba katılmaz. Gerçek sarfiyat farklı olabilir. Yoğunluk 1.15 g/ml varsayılandır; kendi silikonunuzun değerini girin.
- Açık, negatif hacimli veya yönlendirmesi bozuk ağlar reddedilir. Kendisiyle kesişen geometriler için kapsamlı onarım ve kalıp çıkarılabilirlik analizi henüz yoktur.
- Bu sürüm silikonun döküleceği kutuyu üretir; silikon negatifini, iki parçalı kalıbı, kavanoz iç çekirdeğini veya ayrım hattını otomatik tasarlamaz. Kavanoz/sabun/kapak STL'si kutu hesabı için içe alınabilir; fiziksel kalıp kurgusu ayrıca değerlendirilmelidir.
- Masaüstü önizleme şematiktir; 3D yerleşim için OpenSCAD kullanılabilir. Windows GUI ve fiziksel baskı henüz doğrulanmadı.

## Yol haritası

- 0.2: interaktif 3D görünüm, model döndürme, STL onarım raporu, modele daha yakın kutu biçimleri.
- 0.3: kavanoz için çıkarılabilir iç çekirdek, merkezleme, flanş, kayıt pimleri ve parametrik çift parçalı kalıp.
- 0.4: bölme hattı, döküm/hava kanalları, logolu kapak ve sabun çoklu kalıp, test baskıları.
- 1.0: Windows bağımsız paket, proje kaydetme ve gerçek üretim kabul testleri.

## Depo

https://github.com/gokmenbulut/MoldStudio — main dalı.

Uygulama kendi kullanımımız için geliştirilmektedir; abonelik veya ücretli API yoktur. Kaynak için herkese açık dağıtım lisansı bu aşamada seçilmemiştir. Üçüncü taraf kütüphanelerin kendi lisansları geçerlidir.
