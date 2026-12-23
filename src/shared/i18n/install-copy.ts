export const appShortTitles = { ar: "أغصان", de: "Aghsan", en: "Aghsan" } as const;

export const installCopy = {
  ar: {
    title: "ثبّت أغصان", description: "افتح أغصان مباشرة من الشاشة الرئيسية.",
    install: "إضافة إلى الشاشة الرئيسية", never: "عدم إظهار هذا التنبيه مرة أخرى",
    close: "إغلاق", apple: "في Safari، اضغط على مشاركة، ثم إضافة إلى الشاشة الرئيسية. فعّل «فتح كتطبيق ويب» إذا ظهر الخيار.",
    other: "افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». إن لم يظهر الخيار، افتح الرابط في Chrome.",
  },
  de: {
    title: "Aghsan installieren", description: "Öffne Aghsan direkt vom Startbildschirm.",
    install: "Zum Startbildschirm hinzufügen", never: "Diesen Hinweis nicht mehr anzeigen",
    close: "Schließen", apple: "Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Aktiviere „Als Web-App öffnen“, falls diese Option erscheint.",
    other: "Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“. Falls die Option fehlt, öffne den Link in Chrome.",
  },
  en: {
    title: "Install Aghsan", description: "Open Aghsan straight from your home screen.",
    install: "Add to Home Screen", never: "Don’t show this reminder again",
    close: "Close", apple: "In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if that option appears.",
    other: "Open the browser menu and choose Install app or Add to Home screen. If neither appears, open the link in Chrome.",
  },
} as const;
