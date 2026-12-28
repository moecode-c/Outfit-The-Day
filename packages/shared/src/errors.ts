/** API error text → something a shopper can act on, in their language. Unknown text is shown as it is. */
const MESSAGES: Record<string, { en?: string; ar: string }> = {
  // Sign-in and account
  Unauthorized: { en: 'Please sign in again.', ar: 'يرجى تسجيل الدخول مرة أخرى.' },
  Forbidden: { en: 'You do not have access to this.', ar: 'ليس لديك صلاحية لهذا الإجراء.' },
  'Wrong email/phone or password': { ar: 'البريد أو الهاتف أو كلمة المرور غير صحيحة.' },
  'This account is blocked': { ar: 'هذا الحساب موقوف.' },
  'Account blocked': { ar: 'هذا الحساب موقوف.' },
  'Email or phone already registered': { ar: 'البريد الإلكتروني أو الهاتف مسجّل بالفعل.' },
  'Phone already used': { ar: 'رقم الهاتف مستخدم بالفعل.' },
  'Current password is wrong': { ar: 'كلمة المرور الحالية غير صحيحة.' },
  'You still have an order or return in progress. Delete your account once it is finished or cancelled.': { ar: 'لديك طلب أو مرتجع لم يكتمل بعد. يمكنك حذف حسابك بعد اكتماله أو إلغائه.' },
  'Brand and admin accounts are closed by OTD. Please contact us.': { ar: 'حسابات الماركات والإدارة يتم إغلاقها من خلال OTD. يرجى التواصل معنا.' },
  'Link invalid or expired': { ar: 'الرابط غير صالح أو انتهت صلاحيته.' },
  'Invalid link': { en: 'This link is invalid or has expired.', ar: 'الرابط غير صالح أو انتهت صلاحيته.' },
  'This link is invalid or has expired. Request a new one.': { ar: 'الرابط غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.' },
  'Maximum 10 addresses': { ar: 'الحد الأقصى ١٠ عناوين.' },
  'Application already submitted': { ar: 'تم إرسال طلبك بالفعل.' },
  // Bag and checkout
  'Some items changed. Please review your bag.': { ar: 'تغيّرت بعض القطع. يرجى مراجعة حقيبتك.' },
  'An item just sold out. Please review your bag.': { ar: 'نفدت إحدى القطع للتو. يرجى مراجعة حقيبتك.' },
  'Your order is already being placed. Check “Orders” in a moment.': { ar: 'طلبك قيد التنفيذ بالفعل. راجع «الطلبات» بعد لحظات.' },
  'Choose a delivery address': { ar: 'اختر عنوان التوصيل.' },
  'We do not deliver to this governorate yet': { ar: 'لا نوصل إلى هذه المحافظة حاليًا.' },
  'Cash on delivery is unavailable for your account. Please pay with InstaPay.': { ar: 'الدفع عند الاستلام غير متاح لحسابك. يرجى الدفع عبر إنستاباي.' },
  'Invalid coupon code': { ar: 'كود الخصم غير صحيح.' },
  'This coupon is not active yet': { ar: 'كود الخصم لم يبدأ بعد.' },
  'This coupon has expired': { ar: 'انتهت صلاحية كود الخصم.' },
  'This coupon has reached its usage limit': { ar: 'تم استخدام كود الخصم بالكامل.' },
  'You have already used this coupon': { ar: 'لقد استخدمت كود الخصم هذا من قبل.' },
  'This coupon is for first orders only': { ar: 'كود الخصم للطلب الأول فقط.' },
  'This coupon does not apply to the items in your bag': { ar: 'كود الخصم لا ينطبق على القطع في حقيبتك.' },
  // Orders, returns, reviews
  'This order can no longer be cancelled': { ar: 'لم يعد من الممكن إلغاء هذا الطلب.' },
  'This transfer reference was already used on another order': { ar: 'رقم التحويل مستخدم بالفعل في طلب آخر.' },
  'No payment proof needed': { ar: 'لا حاجة لإثبات دفع.' },
  'Only delivered orders can be returned': { ar: 'يمكن إرجاع الطلبات بعد استلامها فقط.' },
  'A return is already open for this order': { ar: 'يوجد طلب إرجاع مفتوح لهذا الطلب.' },
  'Quantity exceeds what can be returned': { ar: 'الكمية أكبر مما يمكن إرجاعه.' },
  'You can review after delivery': { ar: 'يمكنك التقييم بعد الاستلام.' },
  'This return is already disputed': { ar: 'تم الاعتراض على هذا المرتجع بالفعل.' },
  'You can dispute a return after the brand has answered it': { ar: 'يمكنك الاعتراض بعد رد العلامة التجارية على المرتجع.' },
  'Shipped orders cannot be cancelled': { ar: 'لا يمكن إلغاء الطلبات بعد شحنها.' },
  'Already reviewed': { ar: 'تم التقييم بالفعل.' },
  // Seller hub
  'This reference number was already used': { ar: 'رقم المرجع مستخدم بالفعل.' },
  'Sale price must be lower than the price': { ar: 'سعر التخفيض يجب أن يكون أقل من السعر.' },
  'Percent must be between 1 and 99': { ar: 'النسبة يجب أن تكون بين ١ و٩٩.' },
  'End must be after start': { ar: 'تاريخ النهاية يجب أن يكون بعد البداية.' },
  'Looks can only include your own products': { ar: 'الإطلالات تضم منتجاتك فقط.' },
  'Courier name is required': { ar: 'اسم شركة الشحن مطلوب.' },
  'Confirm the InstaPay payment first': { ar: 'أكّد دفع إنستاباي أولًا.' },
  'A reason is required': { ar: 'السبب مطلوب.' },
  'Seller account suspended': { ar: 'حساب البائع موقوف.' },
  'Seller account not approved': { ar: 'لم تتم الموافقة على حساب البائع بعد.' },
  'Each color needs at least one photo': { ar: 'كل لون يحتاج إلى صورة واحدة على الأقل.' },
  'Title required': { ar: 'العنوان مطلوب.' },
  'Price required': { ar: 'السعر مطلوب.' },
  'A name is required': { ar: 'الاسم مطلوب.' },
  'No proof waiting for review': { ar: 'لا يوجد إثبات دفع في انتظار المراجعة.' },
  'Only shipped orders': { en: 'This order has not been shipped.', ar: 'هذا الطلب لم يُشحن بعد.' },
  'End date must be after start date': { ar: 'تاريخ النهاية يجب أن يكون بعد البداية.' },
  'Cannot change visibility in the current status': { en: 'This product can only be hidden while it is live.', ar: 'لا يمكن إخفاء المنتج أو إظهاره في حالته الحالية.' },
  'Invalid category': { en: 'Choose a category.', ar: 'اختر الفئة.' },
  'Invalid size guide': { en: 'Choose one of your size guides.', ar: 'اختر أحد أدلة المقاسات الخاصة بك.' },
  'Admin accounts cannot open a store. Use another account.': { ar: 'لا يمكن لحسابات الإدارة فتح متجر. استخدم حسابًا آخر.' },
  // Admin panel
  'You cannot block yourself': { ar: 'لا يمكنك حظر حسابك.' },
  'Only a super admin can block an admin': { ar: 'المشرف العام فقط يمكنه حظر مشرف.' },
  'You cannot change your own permissions': { ar: 'لا يمكنك تغيير صلاحياتك.' },
  'This account runs a brand. Use another email for the admin account.': { ar: 'هذا الحساب يدير علامة تجارية. استخدم بريدًا آخر لحساب الإدارة.' },
  'Code already exists': { ar: 'الكود موجود بالفعل.' },
  'Percent cannot exceed 100': { ar: 'النسبة لا يمكن أن تتجاوز ١٠٠.' },
  'Pick at least one brand': { ar: 'اختر علامة تجارية واحدة على الأقل.' },
  'Enter a commission rate': { ar: 'أدخل نسبة العمولة.' },
  'This product is already live': { ar: 'هذا المنتج منشور بالفعل.' },
  'This product is not hidden': { ar: 'هذا المنتج غير مخفي.' },
  'A category cannot be inside itself or one of its sub-categories': { ar: 'لا يمكن وضع الفئة داخل نفسها أو داخل إحدى فئاتها الفرعية.' },
  'Category has products — deactivate it instead': { ar: 'الفئة تحتوي على منتجات. أوقفها بدلًا من حذفها.' },
  'Category has sub-categories': { ar: 'الفئة تحتوي على فئات فرعية.' },
  'Payment not pending': { en: 'This payment was already reviewed.', ar: 'تمت مراجعة هذه الدفعة بالفعل.' },
  'Unknown brand': { ar: 'علامة تجارية غير معروفة.' },
  // Files and forms
  'File too large (max 8MB)': { ar: 'الملف كبير جدًا (الحد الأقصى ٨ ميجابايت).' },
  'Unsupported file type': { ar: 'نوع الملف غير مدعوم.' },
  'File content does not match its type': { ar: 'محتوى الملف لا يطابق نوعه.' },
  'The image could not be read': { ar: 'تعذّر قراءة الصورة.' },
  'Invalid Egyptian mobile number': { ar: 'رقم هاتف مصري غير صحيح.' },
  'Invalid email address': { ar: 'بريد إلكتروني غير صحيح.' },
  // Everything else
  'This was just updated. Refresh the page and try again.': { ar: 'تم تحديث هذا للتو. حدّث الصفحة وحاول مرة أخرى.' },
  'Missing or invalid CSRF token. Reload the page and try again.': { en: 'Please reload the page and try again.', ar: 'حدّث الصفحة وحاول مرة أخرى.' },
  'Already exists': { ar: 'موجود بالفعل.' },
  'Not Found': { en: 'This could not be found.', ar: 'غير موجود.' },
  'Internal server error': { en: 'Something went wrong on our side. Please try again.', ar: 'حدث خطأ لدينا. يرجى المحاولة مرة أخرى.' },
  'ThrottlerException: Too Many Requests': { en: 'Too many attempts. Please wait a minute and try again.', ar: 'محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.' },
};

const PATTERNS: [RegExp, { en?: string; ar: string }][] = [
  // Browsers word a lost connection differently: Chrome, Firefox, Safari.
  [/^(Failed to fetch|NetworkError.*|Load failed)$/, { en: 'No connection. Check your internet and try again.', ar: 'لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.' }],
  // A proxy or host answered instead of the API.
  [/^Request failed \(5\d\d\)$/, { en: 'Something went wrong on our side. Please try again.', ar: 'حدث خطأ لدينا. يرجى المحاولة مرة أخرى.' }],
  [/^Request failed \(413\)$/, { en: 'This file is too large.', ar: 'الملف كبير جدًا.' }],
  [/^Minimum order for this coupon is (.+)$/, { ar: 'الحد الأدنى للطلب لاستخدام هذا الكود: $1' }],
  [/^Cash on delivery is limited to (.+) per order\.$/, { ar: 'الدفع عند الاستلام متاح حتى $1 للطلب الواحد.' }],
  [/^(.+) does not accept InstaPay$/, { ar: '$1 لا تقبل الدفع عبر إنستاباي.' }],
  [/^The (\d+)-day return window has passed$/, { ar: 'انتهت مدة الإرجاع ($1 يومًا).' }],
  [/^Duplicate size (.+) for a color$/, { en: 'Size $1 is listed twice for one colour.', ar: 'المقاس $1 مكرر للون نفسه.' }],
  [/^Cannot move from .+ to .+$/, { en: 'This order has already moved on. Refresh the page.', ar: 'تغيّرت حالة هذا الطلب. حدّث الصفحة.' }],
  [/^Cannot \w+ a (return|product) that is .+$/, { en: 'This $1 has already moved on. Refresh the page.', ar: 'تغيّرت الحالة بالفعل. حدّث الصفحة.' }],
  [/^(.+) is not returnable$/, { ar: '$1: غير قابل للإرجاع.' }],
  [/^Too small: expected string to have >=(\d+) characters$/, { en: 'must be at least $1 characters', ar: 'يجب ألا يقل عن $1 حروف' }],
  [/^Too big: expected string to have <=(\d+) characters$/, { en: 'must be at most $1 characters', ar: 'يجب ألا يزيد عن $1 حرفًا' }],
  [/^Invalid input: expected .+, received (undefined|null|NaN)$/, { en: 'is required', ar: 'مطلوب' }],
];

const one = (message: string, locale: string) => {
  const ar = locale === 'ar';
  const exact = Object.hasOwn(MESSAGES, message) ? MESSAGES[message] : undefined;
  if (exact) return ar ? exact.ar : (exact.en ?? message);
  for (const [re, to] of PATTERNS) {
    if (!re.test(message)) continue;
    const text = ar ? to.ar : to.en;
    return text ? message.replace(re, text) : message;
  }
  return message;
};

/** Accepts anything thrown or stored as an error. Validation errors ("field: message · field: message") are handled part by part. */
export function errorText(error: unknown, locale: string): string {
  const message = typeof error === 'string' ? error : ((error as Error | null)?.message ?? '');
  const whole = one(message, locale);
  if (whole !== message) return whole;
  return message
    .split(' · ')
    .map((part) => {
      const field = part.match(/^([\w.]+): ([^]+)$/);
      if (!field) return one(part, locale);
      const text = one(field[2], locale);
      // A translated sentence explains itself; a fragment such as "is required" needs the field name.
      return text !== field[2] && /[.]$/.test(text) ? text : `${field[1]}: ${text}`;
    })
    .join(' · ');
}
