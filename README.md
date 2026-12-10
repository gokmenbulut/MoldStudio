# MoldStudio

**Vita Gratia tarafından başlatılan, herkes için ücretsiz kalıp tasarım yazılımı.**

*Free mold design software for everyone. Built locally, without subscriptions, paid APIs or account requirements. Public development, community feedback and Turkish/English documentation are project goals.*

Sürüm: 0.9.0-dev — ücretsiz kalıp tasarım yazılımının geliştirme sürümü; henüz kararlı üretim sürümü değildir.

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
2. Yuvarlak (`round`) dikdörtgen (`rect`) veya dış hat (`hull`) kutu seçin. Yan silikon payı, duvar, taban, üst/alt boşluk ve karışım yoğunluğunu ayarlayın.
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
- STL modu silikonun döküleceği kutuyu üretir; herhangi bir STL için otomatik ayrım hattı veya negatif kalıp henüz yoktur. Deneysel kavanoz modu silindirik dış silikon ve çekirdek referansını üretir; üretim aparatı değildir. Kavanoz/sabun/kapak STL'si kutu hesabı için içe alınabilir; fiziksel kalıp kurgusu ayrıca değerlendirilmelidir.
- Masaüstü önizleme sürüklenebilir ortografik tel kafes görünümüdür; yüzeylerin bir kısmı görüntü performansı için örneklenir, STL çıktısı sadeleştirilmez. Windows GUI ve fiziksel baskı henüz doğrulanmadı.

## Yol haritası

- 0.2: interaktif 3D görünüm, model döndürme, STL onarım raporu, modele daha yakın kutu biçimleri.
- 0.3: kavanoz için çıkarılabilir iç çekirdek, merkezleme, flanş, kayıt pimleri ve parametrik çift parçalı kalıp.
- 0.4: bölme hattı, döküm/hava kanalları, logolu kapak ve sabun çoklu kalıp, test baskıları.
- 1.0: Windows bağımsız paket, proje kaydetme ve gerçek üretim kabul testleri.

## Depo

https://github.com/gokmenbulut/MoldStudio — main dalı.

## Herkes için ücretsiz / Free for everyone

MoldStudio yalnızca Vita Gratia'nın iç kullanımı için değil, hobi kullanıcıları, küçük üreticiler, tasarımcılar ve 3D baskı topluluğu için geliştirilmektedir. Hedef: ücretsiz indirilebilir Windows uygulaması, hesap zorunluluğu olmadan yerel çalışma, temel ve gelişmiş özelliklerin ücretli lisansla kilitlenmemesi, Türkçe ve İngilizce arayüz ve belgeler. Kullanıcıların STL dosyaları varsayılan olarak yerel kalır. Geliştirme main dalında yürütülür; kararlı sürümler GitHub Releases üzerinden yayımlanacaktır. Hatalar ve öneriler GitHub Issues üzerinden toplanacaktır.

Kaynak deposu herkese açıktır; açık kaynak dağıtım lisansı henüz seçilmemiştir. Ücretsiz kullanım hedefi, kaynak kodunu değiştirme ve yeniden dağıtma izni yerine geçmez. Bu izinler için proje sahibi lisans seçimini onaylamalıdır. Üçüncü taraf bileşenlerin kendi lisansları geçerlidir.

## Test ve sürüm kabul süreci / Testing and release gates

- Her geometri değişikliğinde otomatik testler: kapalı ağ, pozitif hacim, ölçüler, tolerans, STL dışa aktarım ve yeniden içe alma, geçersiz girdi.
- Önemli arayüz değişikliklerinde proje sahibi Windows üzerinde kurulum, açılış, 3D önizleme ve STL dışa aktarım kabul testi yapar. Geliştirici test adımlarını, beklenen sonuçları ve varsa bilinen sınırlamaları paylaşır.
- Yeni kalıp tiplerinde örnek STL, dilimleyici kontrolü ve fiziksel 3D baskı/döküm testi yapılır; özellikle sızdırmazlık, kalıp çıkarılabilirliği, hizalama ve silikon miktarı kontrol edilir.
- Genel kullanıma yönelik sürümlerden önce temiz Windows ortamında paket testi, hata kayıtlarının incelenmesi, Türkçe/İngilizce belgeler ve bilinen sorunlar kontrol edilir. Otomatik, manuel ve fiziksel testler ayrı ayrı raporlanır; yapılmayan testler başarılı olarak işaretlenmez.
- Kullanıcı geri bildirimleri ve test sonuçları bir sonraki sürümün önceliklerini belirler.


## 0.3.0-dev — yeni özellikler / new features

- English/Türkçe UI, interactive wireframe 3D orbit and zoom, individual visibility toggles.
- STL orientation: X/Y/Z rotations in degrees; grid of up to 10×10 identical masters, positive bounding-box gap; combined mesh export. The gap defines space between models, not the outer clearance.
- STL project settings can be saved/reopened as JSON. Projects reference the original STL path, not an embedded copy.
- Experimental cylindrical jar references: outside diameter, height, wall, base and silicone thickness; separate outer/core/finished jar STLs and volume report. No integrated centering jig, draft or vent/pour channels. Core support and physical validation required before casting. Do not treat the reference pieces as ready-to-print silicone tooling.
- Automated Windows/Linux test and Windows PyInstaller preview packaging workflow, subject to GitHub Actions permissions and successful runs. Preview artifacts are not public stable releases.

CLI examples:

```powershell
python moldstudio.py examples/sample-master.stl --shape rect --rotation-x 90 --copies-x 2 --copies-y 2 --copy-gap 12 --output multi-output
python jar.py --diameter 80 --height 90 --jar-wall 6 --jar-base 8 --output jar-output
python -m unittest discover -s tests -v
```

### Windows manual acceptance (pending)

1. Run start-windows.bat, switch English/Türkçe and open examples/sample-master.stl.
2. Generate a rectangular mold, rotate camera with mouse and zoom with wheel; toggle model/box.
3. Set X/Y copies to 2, rotate model, export and check the slicer contains four separate masters and a closed mold box.
4. Save/reopen project settings and check dimensions remain unchanged.
5. Open experimental jar tab, generate 80×90 mm jar with 6 mm wall and 8 mm base, inspect three reference STL files. Do not cast until a separate positioning/support fixture is developed and verified.

## 0.4.0-dev: cylindrical jar printable tooling (experimental)

`python jar_tooling.py --output tooling-output` creates four printable tools and four reference solids. The Jar tab provides the same export with default tooling parameters. This is a prototype for straight round jars, not a validated general-purpose mold solution.

1. Print `print-outer-box.stl` and `print-outer-master.stl`. Seat and securely seal the master to the box floor; its saved position is raised by the floor thickness, so let the slicer place it on the bed separately. Pour compatible silicone to the box rim; after curing, remove the silicone and invert it. The jar cavity opens at the top.
2. Print and seal `print-core-box.stl`; cast silicone up to its rim. Demold the core including the flange. Verify material compatibility and use release agent only as the silicone manufacturer recommends.
3. Print `print-core-bridge.stl` flat. Fit it over the core from below the flange; the flange rests on the inner ring and the outer ring rests on the outer silicone rim. Four openings allow pouring. Verify bridge stiffness, dimensional fit and core centering before using casting material. Do not assume the default fit suits every printer or silicone.
4. Reference STL files (`ref-*`) show desired silicone geometry and finished jar in assembly coordinates. Do not print them as production tools. The report gives approximate material volume; shrinkage, trapped air, fixture volume and waste need physical measurement.

Known limits: no draft angle, locking outer support, tapered/ornamental models, integrated air vents, automatic demolding analysis or tested printing profiles. Physical acceptance pending. Do not use a prototype vessel as a burning candle container until appropriate material and heat/fire safety testing has been completed.

## 0.5.0-dev: model-adapted convex outline

The `hull` box shape follows the convex XY footprint of the rotated master or master array. It offsets each supporting edge by the silicone clearance and print wall thickness, generating a closed box with a flat floor. This is a conservative convex outline, not a fully concave conformal mold or automatic demolding analysis. Acute corners may require a rectangular or round fallback. Compare reported silicone volume before exporting; it is not guaranteed to be lower for every geometry. The interactive preview now samples triangles once instead of processing the entire mesh on every mouse move.

```powershell
python moldstudio.py examples/sample-master.stl --shape hull --clearance 10 --wall 3 --output hull-output
```

## 0.6.0-dev: experimental two-part rigid negative

The Split tab uses the STL master selected on the STL tab, including its scale and rotation (one copy only). The Manifold boolean engine subtracts the master from two blocks separated by a horizontal plane, adds two locating pins and mating holes, and cuts a vertical pour channel plus an optional vertical vent. Channel X/Y coordinates are measured from the centered model, in millimetres. Vent radius zero disables the vent. If a channel cannot reach the cavity, generation rejects it instead of exporting a disconnected hole.

```powershell
python split_mold.py examples/sample-master.stl --margin 12 --split-fraction 0.5 --pour-radius 3 --vent-radius 1 --vent-x 10 --output split-output
```

This mode exports a rigid negative prototype, not validated silicone tooling. An arbitrary STL may have undercuts, inaccessible pockets, insufficient wall strength, or an unsuitable parting plane. Manually check release, print orientation, channel placement, material compatibility and tolerances. No automatic demolding guarantee. No hot-material casting or candle use without material-specific validation.

## 0.7.0-dev: SVG logo master / kapak ve sabun ana modeli

The Logo master tab imports filled vector artwork and creates a round or rectangular flat master, with embossing or engraving and an optional cylindrical lid spigot. The largest logo dimension is scaled to the chosen logo size; artwork is centered and flipped from SVG Y-down to CAD Y-up. Compound path holes are preserved using the SVG fill rule. Text, images, strokes-only artwork, gradients, clipping, masks and external references must first be converted to simple filled paths. Complex curves are approximated; check thin details, print resolution and dimensions.

```powershell
python logo.py examples/sample-logo.svg --width 80 --thickness 5 --logo-size 30 --mode emboss --relief 1 --spigot-diameter 60 --spigot-height 3 --output logo-output
```

Import the resulting `logo-master.stl` on the STL tab to generate a silicone casting box. A logo master is not a validated production mold. For a real lid, measure the jar opening and allow for printer, silicone and casting shrinkage; fit and release require physical tests.

## 0.8.0-dev: STL quality diagnostics and limited repair

The STL tab has Inspect STL and Repair STL buttons. Diagnostics report closed volume, face orientation, boundary and non-manifold edges, duplicate/degenerate faces and connected components. Repair removes duplicate and degenerate faces, fixes orientation and optionally attempts small hole filling. It writes a new STL and before/after JSON report, never overwriting the source. It rejects outputs that still fail basic solid validation. No self-intersection detection, nested cavity reconstruction, large-hole repair or demolding guarantee.

```powershell
python mesh_quality.py examples/sample-master.stl
python mesh_quality.py broken.stl --repair-output repaired --fill-small-holes
```

Windows source startup now tracks the requirements file checksum and updates dependencies when needed; otherwise it runs offline. Linux CI also opens the actual Tk window under Xvfb and switches language as a GUI smoke test. This is not a full manual Windows UI acceptance test.

## 0.9.0-dev: sampled demolding screen and Windows installer

Split mold reports include approximate rigid axial undercut screening, based on sampled nested cross-sections toward the parting plane. The result is a risk indicator only: a clean sampled result does not guarantee demolding, and features between sampled heights may be missed. Models above 100000 triangles skip this screening. The software does not analyze friction, flexible mold deformation or material suitability.

CI builds a portable Windows folder and a per-user NSIS installer preview after all test jobs pass. The installer does not need a separate Python installation or admin rights. It installs into the current user's local program directory and creates Start menu shortcuts. The installer is unsigned; Windows reputation warnings may occur. Do not distribute as a stable release before clean Windows install/uninstall tests, physical tooling validation, dependency notices review, and explicit release approval. Source license remains pending owner decision.
