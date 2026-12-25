import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { z } from 'zod';
import { AdminPerm, AuthUser, CurrentUser, Public, Roles } from '../common/auth';
import { isDuplicateKey } from '../common/errors';
import { allocateCoupon, productDerived, variantPricing } from '../common/pricing';
import { addDays, addHours, cairoDay, cairoDayStart, egp, escapeRegex, inLocale, paginate, randomCode, Zod, zId } from '../common/util';
import { sendDownload } from '../common/exports';
import { SettingsService } from '../db/settings.service';
import { orderInvoicePdf } from './documents';
import { FilesService } from './files';
import { FinanceModule, FinanceService } from './finance';
import { NotifyService } from './notify';

const CartItems = z.array(z.object({ product: zId, variant: zId, qty: z.number().int().min(1).max(20) })).max(100);
const PriceDto = z.object({ items: CartItems, couponCode: z.string().max(40).optional(), governorate: zId.optional() });
const CheckoutDto = z.object({ items: CartItems.min(1), addressId: zId, paymentMethod: z.enum(['COD', 'INSTAPAY']), couponCode: z.string().max(40).optional() });
const ReturnDto = z.object({
  subOrder: zId,
  items: z.array(z.object({ item: zId, qty: z.number().int().min(1) })).min(1),
  reason: z.enum(['FAULTY', 'WRONG_ITEM', 'SIZE', 'CHANGED_MIND', 'OTHER']),
  details: z.string().max(1000).default(''),
  photos: z.array(z.string()).max(6).default([]),
});
const StatusDto = z.object({
  status: z.enum(['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']),
  courier: z.string().trim().max(80).optional(),
  trackingNo: z.string().max(80).optional(),
  note: z.string().max(500).optional(),
});
const Reason = z.object({ reason: z.string().trim().min(2).max(500) });

const STATUS_TEXT: Record<string, { en: string; ar: string }> = {
  CONFIRMED: { en: 'confirmed', ar: 'تم تأكيده' },
  PROCESSING: { en: 'being prepared', ar: 'قيد التجهيز' },
  SHIPPED: { en: 'on its way', ar: 'في الطريق إليك' },
  DELIVERED: { en: 'delivered', ar: 'تم التوصيل' },
  CANCELLED: { en: 'cancelled', ar: 'تم إلغاؤه' },
};

/** A brand's part of an order as its customer may see it: without the commission and OTD's internal notes. */
function forCustomer(doc: any) {
  const { commissionAmount, events, items, ...sub } = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  void commissionAmount;
  return {
    ...sub,
    items: (items ?? []).map(({ commissionRate, ...i }: any) => (void commissionRate, i)),
    events: (events ?? []).filter((e: any) => e.status !== 'ADMIN_NOTE'),
  };
}

@Injectable()
export class OrdersService {
  private readonly log = new Logger('Orders');
  /** Customers with a checkout in progress, so a double click cannot place two orders or use a coupon twice. */
  private readonly checkingOut = new Set<string>();

  constructor(
    @InjectModel('Product') readonly products: Model<any>,
    @InjectModel('Seller') readonly sellers: Model<any>,
    @InjectModel('User') readonly users: Model<any>,
    @InjectModel('Governorate') readonly govs: Model<any>,
    @InjectModel('Coupon') readonly coupons: Model<any>,
    @InjectModel('CouponRedemption') readonly redemptions: Model<any>,
    @InjectModel('Order') readonly orders: Model<any>,
    @InjectModel('SubOrder') readonly subs: Model<any>,
    @InjectModel('PaymentRef') readonly refs: Model<any>,
    @InjectModel('Return') readonly returns: Model<any>,
    @InjectModel('Review') readonly reviews: Model<any>,
    @InjectModel('Category') readonly categories: Model<any>,
    readonly settings: SettingsService,
    readonly notify: NotifyService,
    readonly files: FilesService,
    readonly finance: FinanceService,
  ) {}

  /* ═════════ Cart pricing (single source of truth for bag + checkout) ═════════ */
  async price(input: z.infer<typeof PriceDto>, user?: AuthUser) {
    const defaultFee = await this.settings.get('defaultShippingFee');
    const ids = [...new Set(input.items.map((i) => i.product))];
    const products = await this.products.find({ _id: { $in: ids } }).lean<any[]>();
    const sellerIds = [...new Set(products.map((p) => String(p.seller)))];
    const sellers = await this.sellers.find({ _id: { $in: sellerIds } }).lean<any[]>();
    const gov = input.governorate ? await this.govs.findById(input.governorate).lean<any>() : null;
    const issues: string[] = [];

    const lines = input.items.map((ci, idx) => {
      const p = products.find((x) => String(x._id) === ci.product);
      const v = p?.variants.find((x: any) => String(x._id) === ci.variant);
      const seller = p && sellers.find((s) => String(s._id) === String(p.seller));
      const color = v && p.colors.find((c: any) => String(c._id) === String(v.color));
      let issue: string | null = null;
      if (!p || !v || p.status !== 'LIVE' || !p.sellerActive || seller?.status !== 'APPROVED') issue = 'UNAVAILABLE';
      else if (v.stock <= 0) issue = 'OUT_OF_STOCK';
      else if (v.stock < ci.qty) issue = 'LOW_STOCK';
      if (issue) issues.push(issue);
      const pr = p && v ? variantPricing(p, v) : { original: 0, price: 0, onSale: false };
      const qty = issue === 'LOW_STOCK' ? v.stock : ci.qty;
      return {
        key: `${idx}`,
        product: ci.product,
        variant: ci.variant,
        slug: p?.slug,
        title: p?.title,
        colorName: color?.name,
        size: v?.size,
        sku: v?.sku,
        image: color?.images?.[0] ?? p?.colors?.[0]?.images?.[0],
        seller: p ? String(p.seller) : '',
        category: p?.category,
        original: pr.original,
        price: pr.price,
        onSale: pr.onSale,
        qty: ci.qty,
        stock: v?.stock ?? 0,
        lineTotal: issue === 'UNAVAILABLE' || issue === 'OUT_OF_STOCK' ? 0 : pr.price * qty,
        issue,
        couponShare: 0,
      };
    });
    const valid = lines.filter((l) => l.lineTotal > 0);

    // Coupon
    let coupon: any = null;
    let couponResult = { total: 0, shares: {} as Record<string, number> };
    let couponError: string | null = null;
    if (input.couponCode) {
      const r = await this.checkCoupon(input.couponCode, valid, user);
      if (r.error) couponError = r.error;
      else {
        coupon = r.coupon;
        couponResult = r.result!;
        for (const l of lines) l.couponShare = couponResult.shares[l.key] ?? 0;
      }
    }

    const groups = sellers
      .map((s) => {
        const items = lines.filter((l) => l.seller === String(s._id));
        const itemsTotal = items.reduce((t, l) => t + l.lineTotal, 0);
        const couponShare = items.reduce((t, l) => t + l.couponShare, 0);
        const shipping = this.shippingFee(s, gov, itemsTotal, defaultFee);
        return {
          seller: { _id: s._id, storeName: s.storeName, slug: s.slug, instapayHandle: s.instapayHandle },
          items,
          itemsTotal,
          couponShare,
          shippingFee: itemsTotal > 0 ? shipping.fee : 0,
          etaDays: shipping.etaDays,
          total: itemsTotal - couponShare + (itemsTotal > 0 ? shipping.fee : 0),
        };
      })
      .filter((g) => g.items.length);

    const totals = {
      items: groups.reduce((t, g) => t + g.itemsTotal, 0),
      savings: valid.reduce((t, l) => t + (l.original - l.price) * l.qty, 0),
      coupon: couponResult.total,
      shipping: groups.reduce((t, g) => t + g.shippingFee, 0),
      total: groups.reduce((t, g) => t + g.total, 0),
    };
    return { groups, totals, coupon: coupon ? { code: coupon.code, discount: couponResult.total } : null, couponError, issues, shippingKnown: !!gov };
  }

  /** Brand's price for the governorate → brand's flat fee → the governorate's fee → platform default (address not known yet). */
  shippingFee(seller: any, gov: any, itemsTotal: number, defaultFee: number) {
    const ship = seller.shipping ?? {};
    const rule = gov && (ship.perGovernorate ?? []).find((r: any) => String(r.governorate) === String(gov._id));
    let fee = rule?.fee ?? ship.flatFee ?? gov?.shippingFee ?? defaultFee;
    if (ship.freeAbove && itemsTotal >= ship.freeAbove) fee = 0;
    return { fee, etaDays: rule?.etaDays ?? gov?.etaDays ?? 3 };
  }

  async checkCoupon(code: string, lines: any[], user?: AuthUser) {
    const c = await this.coupons.findOne({ code: code.trim().toUpperCase() }).lean<any>();
    const now = new Date();
    const fail = (error: string) => ({ error, coupon: null, result: null });
    if (!c || !c.active) return fail('Invalid coupon code');
    if (c.startsAt && now < c.startsAt) return fail('This coupon is not active yet');
    if (c.endsAt && now > c.endsAt) return fail('This coupon has expired');
    if (c.usageLimit && c.usedCount >= c.usageLimit) return fail('This coupon has reached its usage limit');
    // Guests: the per-customer rules are checked at checkout, once we know who they are.
    if (user) {
      if (c.perCustomerLimit && (await this.redemptions.countDocuments({ coupon: c._id, user: user.id })) >= c.perCustomerLimit) return fail('You have already used this coupon');
      if (c.newCustomersOnly && (await this.orders.exists({ customer: user.id }))) return fail('This coupon is for first orders only');
    }
    const subtotal = lines.reduce((t, l) => t + l.lineTotal, 0);
    if (c.minOrder && subtotal < c.minOrder) return fail(`Minimum order for this coupon is ${egp(c.minOrder)}`);
    const result = allocateCoupon(c, lines.map((l) => ({ key: l.key, seller: l.seller, lineTotal: l.lineTotal, onSale: l.onSale })));
    if (!result.total) return fail('This coupon does not apply to the items in your bag');
    return { error: null, coupon: c, result };
  }

  /* ═════════ Checkout ═════════ */
  async checkout(user: AuthUser, dto: z.infer<typeof CheckoutDto>) {
    if (this.checkingOut.has(user.id)) throw new ConflictException({ message: 'Your order is already being placed. Check “Orders” in a moment.' });
    this.checkingOut.add(user.id);
    try {
      return await this.placeOrder(user, dto);
    } finally {
      this.checkingOut.delete(user.id);
    }
  }

  private async placeOrder(user: AuthUser, dto: z.infer<typeof CheckoutDto>) {
    const u = await this.users.findById(user.id).lean<any>();
    if (!u || u.blockedAt) throw new ForbiddenException('Account blocked');
    const address = u.addresses.find((a: any) => String(a._id) === dto.addressId);
    if (!address) throw new BadRequestException('Choose a delivery address');
    const gov = await this.govs.findById(address.governorate).lean<any>();
    if (!gov?.active) throw new BadRequestException('We do not deliver to this governorate yet');

    const priced = await this.price({ items: dto.items, couponCode: dto.couponCode, governorate: String(address.governorate) }, user);
    if (priced.issues.length) throw new ConflictException({ message: 'Some items changed. Please review your bag.', cart: priced });
    if (dto.couponCode && priced.couponError) throw new BadRequestException(priced.couponError);

    const s = await this.settings.all();
    if (dto.paymentMethod === 'COD') {
      if (u.codFailures >= s.codMaxFailures) throw new BadRequestException('Cash on delivery is unavailable for your account. Please pay with InstaPay.');
      if (priced.totals.total > s.codMaxOrder) throw new BadRequestException(`Cash on delivery is limited to ${egp(s.codMaxOrder)} per order.`);
    } else {
      const missing = priced.groups.find((g) => !g.seller.instapayHandle);
      if (missing) throw new BadRequestException(`${inLocale(missing.seller.storeName, u.locale === 'ar' ? 'ar' : 'en')} does not accept InstaPay`);
    }

    // 1) Reserve stock atomically, rolling back on any failure.
    const reserved: { product: string; variant: string; qty: number }[] = [];
    let couponDoc: any = null;
    const rollback = async () => {
      for (const r of reserved) await this.addStock(r.product, r.variant, r.qty);
      if (couponDoc) await this.coupons.updateOne({ _id: couponDoc._id }, { $inc: { usedCount: -1 } });
    };
    for (const g of priced.groups) {
      for (const l of g.items) {
        const r = await this.products.updateOne(
          { _id: l.product, status: 'LIVE', variants: { $elemMatch: { _id: new Types.ObjectId(l.variant), stock: { $gte: l.qty } } } },
          { $inc: { 'variants.$.stock': -l.qty, __v: 1 } },
        );
        if (!r.modifiedCount) {
          await rollback();
          throw new ConflictException({ message: 'An item just sold out. Please review your bag.' });
        }
        reserved.push({ product: l.product, variant: l.variant, qty: l.qty });
      }
    }

    // 2) Consume coupon atomically.
    if (priced.coupon) {
      couponDoc = await this.coupons.findOneAndUpdate(
        { code: priced.coupon.code, $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] },
        { $inc: { usedCount: 1 } },
        { returnDocument: 'after' },
      );
      if (!couponDoc) {
        await rollback();
        throw new BadRequestException('This coupon has reached its usage limit');
      }
    }

    // 3) Create order + sub-orders with locked prices, coupon shares and commission rates.
    const now = new Date();
    const instapay = dto.paymentMethod === 'INSTAPAY';
    const number = `OTD${cairoDay(now).slice(2).replace(/-/g, '')}${randomCode(5)}`;
    const addressSnap = { ...address, governorateName: gov.name };
    const orderId = new Types.ObjectId();
    const placed: { sub: any; seller: any }[] = [];
    try {
      for (const [i, g] of priced.groups.entries()) {
        const seller = await this.sellers.findById(g.seller._id).lean<any>();
        const items: any[] = [];
        for (const l of g.items) {
          const cat = await this.categories.findById(l.category).select('returnable').lean<any>();
          items.push({
            product: l.product,
            variant: l.variant,
            title: l.title,
            colorName: l.colorName,
            size: l.size,
            sku: l.sku,
            image: l.image,
            originalPrice: l.original,
            unitPrice: l.price,
            qty: l.qty,
            lineTotal: l.lineTotal,
            couponShare: l.couponShare,
            commissionRate: await this.finance.commissionRate(seller, l.category),
            category: l.category,
            returnable: cat?.returnable !== false,
          });
        }
        const sub = await this.subs.create({
          order: orderId,
          number: `${number}-${i + 1}`,
          customer: user.id,
          seller: g.seller._id,
          items,
          itemsTotal: g.itemsTotal,
          couponShare: g.couponShare,
          shippingFee: g.shippingFee,
          total: g.total,
          paymentMethod: dto.paymentMethod,
          paymentStatus: instapay ? 'AWAITING_PROOF' : 'COD_PENDING',
          instapayHandle: instapay ? seller.instapayHandle : undefined,
          proofDeadline: instapay ? addHours(now, s.instapayProofHours) : undefined,
          status: instapay ? 'AWAITING_PAYMENT' : 'PENDING',
          events: [{ status: instapay ? 'AWAITING_PAYMENT' : 'PENDING', by: user.id }],
          address: addressSnap,
        });
        placed.push({ sub, seller });
      }
      await this.orders.create({
        _id: orderId,
        number,
        customer: user.id,
        address: addressSnap,
        coupon: couponDoc ? { id: couponDoc._id, code: couponDoc.code } : undefined,
        totals: { items: priced.totals.items, coupon: priced.totals.coupon, shipping: priced.totals.shipping, total: priced.totals.total },
        subOrders: placed.map((p) => p.sub._id),
        locale: u.locale,
      });
      if (couponDoc) await this.redemptions.create({ coupon: couponDoc._id, user: user.id, order: orderId, amount: priced.totals.coupon });
    } catch (e) {
      // Nothing half-placed: no order, stock and coupon given back.
      await this.subs.deleteMany({ order: orderId });
      await this.orders.deleteOne({ _id: orderId });
      await rollback();
      throw e;
    }

    // 4) The order exists: from here on nothing may turn it into an error for the customer.
    await this.users.updateOne({ _id: user.id }, { $inc: { ordersCount: 1 }, cart: [] });
    for (const id of new Set(reserved.map((r) => r.product))) await this.syncStock(id);
    for (const { sub, seller } of placed) {
      await this.notify.notify(seller.user, 'NEW_ORDER', { en: `New order ${sub.number}`, ar: `طلب جديد ${sub.number}` }, `/seller/orders/${sub._id}`, {
        body: {
          en: `${sub.items.length} item(s), ${egp(sub.total)} · ${instapay ? 'InstaPay — wait for the customer’s transfer proof.' : 'Cash on delivery — please confirm the order.'}`,
          ar: `${sub.items.length} منتج، ${egp(sub.total)} · ${instapay ? 'إنستاباي — انتظر صورة التحويل من العميل.' : 'الدفع عند الاستلام — يرجى تأكيد الطلب.'}`,
        },
      });
    }
    await this.notify.notify(user.id, 'ORDER_PLACED', { en: `Order ${number} placed`, ar: `تم استلام طلبك ${number}` }, `/account/orders/${number}`, {
      body: {
        en: `Thank you! Total ${egp(priced.totals.total)}.${dto.paymentMethod === 'INSTAPAY' ? ` Please send the InstaPay transfer(s) and upload the screenshot within ${s.instapayProofHours} hours.` : ''}`,
        ar: `شكرًا لك! الإجمالي ${egp(priced.totals.total)}.${dto.paymentMethod === 'INSTAPAY' ? ` يرجى إرسال التحويل عبر إنستاباي ورفع الصورة خلال ${s.instapayProofHours} ساعة.` : ''}`,
      },
    });
    return { number, orderId };
  }

  /* ═════════ Shared helpers ═════════ */
  private addStock(product: any, variant: any, qty: number) {
    return this.products.updateOne({ _id: product, 'variants._id': variant }, { $inc: { 'variants.$.stock': qty, __v: 1 } });
  }

  /** Recomputes total stock and the sizes in stock inside the database, so simultaneous orders cannot overwrite each other. */
  private syncStock(product: any) {
    const inStock = { $filter: { input: '$variants', as: 'v', cond: { $gt: ['$$v.stock', 0] } } };
    return this.products.updateOne(
      { _id: product },
      [{ $set: { totalStock: { $sum: '$variants.stock' }, sizes: { $setUnion: [{ $map: { input: inStock, as: 'v', in: '$$v.size' } }, []] } } }],
      { updatePipeline: true },
    );
  }

  async releaseStock(sub: any, onlyItems?: { item: any; qty: number }[]) {
    const list = onlyItems
      ? onlyItems.map((r) => ({ it: sub.items.find((i: any) => String(i._id) === String(r.item)), qty: r.qty }))
      : sub.items.map((it: any) => ({ it, qty: it.qty }));
    for (const { it, qty } of list) {
      if (!it) continue;
      await this.addStock(it.product, it.variant, qty);
      await this.syncStock(it.product);
    }
  }

  async cancel(sub: any, by: string, reason: string, who: 'customer' | 'seller' | 'system' | 'admin') {
    if (!['AWAITING_PAYMENT', 'PENDING', 'CONFIRMED', 'PROCESSING'].includes(sub.status)) throw new BadRequestException('This order can no longer be cancelled');
    sub.status = 'CANCELLED';
    sub.cancelReason = reason;
    sub.events.push({ status: 'CANCELLED', by, note: `${who}: ${reason}` });
    await sub.save();
    await this.releaseStock(sub);
    const seller = await this.sellers.findById(sub.seller).lean<any>();
    const t = { en: `Order ${sub.number} cancelled`, ar: `تم إلغاء الطلب ${sub.number}` };
    const body = { body: { en: `Reason: ${reason}`, ar: `السبب: ${reason}` } };
    if (who !== 'customer') await this.notify.notify(sub.customer, 'ORDER_CANCELLED', t, `/account/orders/${sub.number.split('-')[0]}`, body);
    if (who !== 'seller') await this.notify.notify(seller.user, 'ORDER_CANCELLED', t, `/seller/orders/${sub._id}`, body);
    return sub;
  }

  async setStatus(sub: any, by: string, dto: z.infer<typeof StatusDto>) {
    const allowed: Record<string, string[]> = {
      PENDING: ['CONFIRMED'],
      CONFIRMED: ['PROCESSING', 'SHIPPED'],
      PROCESSING: ['SHIPPED'],
      SHIPPED: ['DELIVERED'],
    };
    if (!(allowed[sub.status] ?? []).includes(dto.status)) throw new BadRequestException(`Cannot move from ${sub.status} to ${dto.status}`);
    if (sub.paymentMethod === 'INSTAPAY' && sub.paymentStatus !== 'CONFIRMED') throw new BadRequestException('Confirm the InstaPay payment first');
    if (dto.status === 'SHIPPED') {
      if (!dto.courier) throw new BadRequestException('Courier name is required');
      sub.courier = dto.courier;
      sub.trackingNo = dto.trackingNo;
      sub.shippingNote = dto.note;
    }
    sub.status = dto.status;
    sub.events.push({ status: dto.status, by, note: dto.note });
    if (dto.status === 'DELIVERED') {
      sub.deliveredAt = new Date();
      if (sub.paymentMethod === 'COD') sub.paymentStatus = 'COLLECTED';
      sub.commissionAmount = this.finance.commissionOf(sub);
    }
    await sub.save(); // first: a repeated click fails here, before any money is booked
    if (dto.status === 'DELIVERED') {
      await this.finance.onDelivered(sub);
      for (const it of sub.items) await this.products.updateOne({ _id: it.product }, { $inc: { soldCount: it.qty } });
    }
    const st = STATUS_TEXT[dto.status];
    const shippedWith = `${sub.courier}${sub.trackingNo ? ` #${sub.trackingNo}` : ''}`;
    // Statuses listed here also send an email; the others only show in the site's notifications.
    const emails: Record<string, { en: string; ar: string }> = {
      CONFIRMED: { en: 'Your order is confirmed and will be prepared for shipping.', ar: 'تم تأكيد طلبك وسيتم تجهيزه للشحن.' },
      SHIPPED: { en: `Shipped with ${shippedWith}.`, ar: `تم الشحن مع ${shippedWith}.` },
      DELIVERED: { en: 'We hope you love it. You can now leave a review.', ar: 'نتمنى أن تنال إعجابك. يمكنك الآن كتابة تقييم.' },
    };
    const body = emails[dto.status];
    await this.notify.notify(
      sub.customer,
      `ORDER_${dto.status}`,
      { en: `Your order ${sub.number} is ${st.en}`, ar: `طلبك ${sub.number} ${st.ar}` },
      `/account/orders/${sub.number.split('-')[0]}`,
      body && { body },
    );
    return sub;
  }

  async subForSeller(userId: string, id: string) {
    const seller = await this.sellers.findOne({ user: userId }).lean<any>();
    if (!seller) throw new ForbiddenException();
    const sub = await this.subs.findOne({ _id: id, seller: seller._id });
    if (!sub) throw new NotFoundException();
    return { sub, seller };
  }

  /* ═════════ Background jobs ═════════ */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async expireInstapay() {
    const late = await this.subs.find({ status: 'AWAITING_PAYMENT', paymentStatus: { $in: ['AWAITING_PROOF', 'REJECTED'] }, proofDeadline: { $lt: new Date() } });
    for (const sub of late) await this.cancel(sub, sub.customer, 'InstaPay payment proof not received in time', 'system').catch((e) => this.log.error(e));
  }

  @Cron(CronExpression.EVERY_HOUR)
  async flagLateReturns() {
    const late = await this.returns.find({ status: 'REQUESTED', flagged: false, sellerDeadline: { $lt: new Date() } });
    const admins = await this.users.find({ role: 'ADMIN' }).select('_id').lean();
    for (const r of late) {
      r.flagged = true;
      r.events.push({ status: 'FLAGGED', note: 'Seller did not respond in time' });
      await r.save();
      for (const a of admins) await this.notify.notify(a._id, 'RETURN_FLAGGED', { en: `Return ${r.number} needs attention`, ar: `مرتجع ${r.number} يحتاج متابعة` }, '/admin/returns');
    }
  }

  /** Keeps sale badges / prices correct when discounts start or end. */
  @Cron(CronExpression.EVERY_30_MINUTES)
  async refreshDiscounts() {
    const ps = await this.products.find({ 'discount.type': { $ne: null } }).lean<any[]>();
    for (const p of ps) {
      const { effectivePrice, onSale } = productDerived(p);
      if (effectivePrice !== p.effectivePrice || onSale !== p.onSale) await this.products.updateOne({ _id: p._id }, { effectivePrice, onSale });
    }
  }
}

/* ═════════ Customer ═════════ */
@Controller()
export class CustomerOrdersController {
  constructor(private readonly o: OrdersService) {}

  @Public()
  @Post('cart/price')
  price(@Body(new Zod(PriceDto)) b: z.infer<typeof PriceDto>, @CurrentUser() u?: AuthUser) {
    return this.o.price(b, u);
  }

  @Post('orders')
  checkout(@CurrentUser() u: AuthUser, @Body(new Zod(CheckoutDto)) b: z.infer<typeof CheckoutDto>) {
    return this.o.checkout(u, b);
  }

  @Get('orders')
  async mine(@CurrentUser() u: AuthUser, @Query() q: any) {
    const { limit, skip } = paginate(q, 50);
    return this.o.orders
      .find({ customer: u.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: 'subOrders', select: 'number status paymentMethod paymentStatus items.image items.title total seller', populate: { path: 'seller', select: 'storeName slug' } })
      .lean();
  }

  private async ownOrder(u: AuthUser, number: string) {
    const order = await this.o.orders
      .findOne({ number, customer: u.id })
      .populate({ path: 'subOrders', populate: { path: 'seller', select: 'storeName slug logo phone email instapayHandle' } })
      .lean<any>();
    if (!order) throw new NotFoundException();
    return order;
  }

  /** The printable invoice as a generated PDF. */
  @Get('orders/:number/invoice/pdf')
  async invoicePdf(@CurrentUser() u: AuthUser, @Param('number') number: string, @Res() res: Response) {
    sendDownload(res, await orderInvoicePdf(await this.ownOrder(u, number)), 'pdf', `otd-invoice-${number}`);
  }

  @Get('orders/:number')
  async one(@CurrentUser() u: AuthUser, @Param('number') number: string) {
    const order = await this.ownOrder(u, number);
    const returns = await this.o.returns.find({ subOrder: { $in: order.subOrders.map((s: any) => s._id) } }).lean();
    const window = await this.o.settings.get('returnWindowDays');
    return { ...order, subOrders: order.subOrders.map(forCustomer), returns, returnWindowDays: window };
  }

  @Post('orders/sub/:id/proof')
  async proof(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(z.object({ file: z.string().min(1), referenceNo: z.string().min(4).max(60) }))) b: any) {
    const sub = await this.o.subs.findOne({ _id: id, customer: u.id });
    if (!sub) throw new NotFoundException();
    if (sub.status !== 'AWAITING_PAYMENT' || !['AWAITING_PROOF', 'REJECTED'].includes(sub.paymentStatus)) throw new BadRequestException('No payment proof needed');
    await this.o.files.assertOwned(b.file, u.id);
    const ref = b.referenceNo.trim().toUpperCase();
    try {
      await this.o.refs.create({ ref, kind: 'CUSTOMER_PAYMENT', owner: sub._id });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      // The same transfer may be sent again for this order, after a proof was rejected (e.g. a blurry screenshot).
      if (!(await this.o.refs.exists({ ref, owner: sub._id }))) throw new BadRequestException('This transfer reference was already used on another order');
    }
    const seller = await this.o.sellers.findById(sub.seller).lean<any>();
    await this.o.files.share(b.file, [seller.user]);
    sub.proofs.push({ file: b.file, referenceNo: ref });
    sub.paymentStatus = 'PROOF_SUBMITTED';
    sub.proofDeadline = undefined;
    sub.events.push({ status: 'PROOF_SUBMITTED', by: u.id, note: b.referenceNo });
    await sub.save();
    await this.o.notify.notify(seller.user, 'PROOF_SUBMITTED', { en: `Payment proof for ${sub.number}`, ar: `إثبات دفع للطلب ${sub.number}` }, `/seller/orders/${sub._id}`, {
      body: { en: `Check ${egp(sub.total)} in your InstaPay account and confirm.`, ar: `تحقق من وصول ${egp(sub.total)} إلى حسابك على إنستاباي ثم أكّد.` },
    });
    return forCustomer(sub);
  }

  @Post('orders/sub/:id/cancel')
  async cancel(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(Reason)) b: { reason: string }) {
    const sub = await this.o.subs.findOne({ _id: id, customer: u.id });
    if (!sub) throw new NotFoundException();
    if (['SHIPPED', 'DELIVERED'].includes(sub.status)) throw new BadRequestException('Shipped orders cannot be cancelled');
    return forCustomer(await this.o.cancel(sub, u.id, b.reason, 'customer'));
  }

  /* returns */
  @Get('returns')
  myReturns(@CurrentUser() u: AuthUser) {
    return this.o.returns.find({ customer: u.id }).sort({ createdAt: -1 }).populate('seller', 'storeName').populate('subOrder', 'number items').lean();
  }

  @Post('returns')
  async requestReturn(@CurrentUser() u: AuthUser, @Body(new Zod(ReturnDto)) b: z.infer<typeof ReturnDto>) {
    const sub = await this.o.subs.findOne({ _id: b.subOrder, customer: u.id });
    if (!sub) throw new NotFoundException();
    if (sub.status !== 'DELIVERED') throw new BadRequestException('Only delivered orders can be returned');
    const s = await this.o.settings.all();
    if (addDays(sub.deliveredAt, s.returnWindowDays) < new Date()) throw new BadRequestException(`The ${s.returnWindowDays}-day return window has passed`);
    if (await this.o.returns.exists({ subOrder: sub._id, status: { $in: ['REQUESTED', 'APPROVED', 'RECEIVED'] } })) throw new BadRequestException('A return is already open for this order');
    // The same item may be listed twice; what counts is the total.
    const qty = new Map<string, number>();
    for (const r of b.items) qty.set(r.item, (qty.get(r.item) ?? 0) + r.qty);
    const items = [...qty].map(([item, n]) => ({ item, qty: n }));
    for (const r of items) {
      const it = sub.items.id(r.item);
      if (!it) throw new BadRequestException('Unknown item');
      if (!it.returnable) throw new BadRequestException(`${inLocale(it.title, 'en')} is not returnable`);
      if (r.qty > it.qty - it.returnedQty) throw new BadRequestException('Quantity exceeds what can be returned');
    }
    for (const p of b.photos) await this.o.files.assertOwned(p, u.id);
    const seller = await this.o.sellers.findById(sub.seller).lean<any>();
    for (const p of b.photos) await this.o.files.share(p, [seller.user]);
    const before = await this.o.returns.countDocuments({ subOrder: sub._id });
    // Claim the order first, so a double click opens one return.
    sub.status = 'RETURN_REQUESTED';
    sub.events.push({ status: 'RETURN_REQUESTED', by: u.id });
    await sub.save();
    const ret = await this.o.returns.create({
      ...b,
      items,
      number: `R-${sub.number}${before ? `-${before + 1}` : ''}`,
      customer: u.id,
      seller: sub.seller,
      returnShippingPaidBy: ['FAULTY', 'WRONG_ITEM'].includes(b.reason) ? 'SELLER' : 'CUSTOMER',
      sellerDeadline: addDays(new Date(), s.sellerReturnResponseDays),
      events: [{ status: 'REQUESTED', by: u.id, note: b.details }],
    });
    await this.o.notify.notify(seller.user, 'RETURN_REQUESTED', { en: `Return requested on ${sub.number}`, ar: `طلب إرجاع على ${sub.number}` }, `/seller/returns`, {
      body: { en: `Please respond within ${s.sellerReturnResponseDays} days.`, ar: `يرجى الرد خلال ${s.sellerReturnResponseDays} أيام.` },
    });
    return ret;
  }

  @Post('returns/:id/dispute')
  async dispute(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(Reason)) b: { reason: string }) {
    const r = await this.o.returns.findOne({ _id: id, customer: u.id });
    if (!r) throw new NotFoundException();
    // Like the order page: once the seller has decided (rejected or refunded), and once.
    if (!['REJECTED', 'REFUNDED'].includes(r.status)) throw new BadRequestException('You can dispute a return after the brand has answered it');
    if (r.disputed) throw new BadRequestException('This return is already disputed');
    r.disputed = true;
    r.flagged = true;
    r.events.push({ status: 'DISPUTED', by: u.id, note: b.reason });
    await r.save();
    const admins = await this.o.users.find({ role: 'ADMIN' }).select('_id').lean();
    for (const a of admins) await this.o.notify.notify(a._id, 'RETURN_DISPUTE', { en: `Dispute on ${r.number}`, ar: `نزاع على ${r.number}` }, '/admin/returns');
    return r;
  }

  /* reviews */
  @Post('reviews')
  async review(
    @CurrentUser() u: AuthUser,
    @Body(new Zod(z.object({ subOrder: zId, item: zId, rating: z.number().int().min(1).max(5), text: z.string().max(2000).default('') }))) b: any,
  ) {
    const sub = await this.o.subs.findOne({ _id: b.subOrder, customer: u.id });
    if (!sub || !['DELIVERED', 'RETURN_REQUESTED', 'RETURNED'].includes(sub.status) || !sub.deliveredAt) throw new BadRequestException('You can review after delivery');
    const it = sub.items.id(b.item);
    if (!it) throw new NotFoundException();
    if (it.reviewed || (await this.o.reviews.exists({ product: it.product, subOrder: sub._id }))) throw new BadRequestException('Already reviewed');
    const review = await this.o.reviews.create({ product: it.product, seller: sub.seller, user: u.id, subOrder: sub._id, rating: b.rating, text: b.text });
    // One review per product and order, even when it was bought in two sizes.
    await this.o.subs.updateOne({ _id: sub._id }, { $set: { 'items.$[i].reviewed': true } }, { arrayFilters: [{ 'i.product': it.product }] });
    await recomputeRatings(this.o, it.product, sub.seller);
    return review;
  }
}

export async function recomputeRatings(o: { reviews: Model<any>; products: Model<any>; sellers: Model<any> }, productId: any, sellerId: any) {
  const agg = async (match: any) => (await o.reviews.aggregate([{ $match: { ...match, hidden: false } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]))[0];
  const p = await agg({ product: new Types.ObjectId(String(productId)) });
  const s = await agg({ seller: new Types.ObjectId(String(sellerId)) });
  await o.products.updateOne({ _id: productId }, { rating: Math.round((p?.avg ?? 0) * 10) / 10, ratingCount: p?.n ?? 0 });
  await o.sellers.updateOne({ _id: sellerId }, { rating: Math.round((s?.avg ?? 0) * 10) / 10, ratingCount: s?.n ?? 0 });
}

/* ═════════ Seller ═════════ */
@Roles('SELLER')
@Controller('seller')
export class SellerOrdersController {
  constructor(private readonly o: OrdersService) {}

  @Get('orders')
  async list(@CurrentUser() u: AuthUser, @Query() q: any) {
    const seller = await this.o.sellers.findOne({ user: u.id }).lean<any>();
    if (!seller) throw new ForbiddenException();
    const { page, limit, skip } = paginate(q, 100);
    const f: any = { seller: seller._id };
    if (q.status) f.status = q.status;
    if (q.q) f.number = { $regex: escapeRegex(q.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.o.subs.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('customer', 'name phone').lean(),
      this.o.subs.countDocuments(f),
    ]);
    return { items, total, page, pages: Math.ceil(total / limit) };
  }

  @Get('orders/:id')
  async one(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    const { sub } = await this.o.subForSeller(u.id, id);
    await sub.populate('customer', 'name phone email');
    return sub;
  }

  @Post('orders/:id/status')
  async status(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(StatusDto)) b: z.infer<typeof StatusDto>) {
    const { sub } = await this.o.subForSeller(u.id, id);
    return this.o.setStatus(sub, u.id, b);
  }

  @Post('orders/:id/payment/:action')
  async payment(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('action') action: string, @Body() body: any) {
    const { sub } = await this.o.subForSeller(u.id, id);
    // A cancelled order keeps its PROOF_SUBMITTED payment status; confirming it would bring the order back without its stock.
    if (sub.status !== 'AWAITING_PAYMENT' || sub.paymentStatus !== 'PROOF_SUBMITTED') throw new BadRequestException('No proof waiting for review');
    const proof = sub.proofs[sub.proofs.length - 1];
    if (action === 'confirm') {
      proof.status = 'CONFIRMED';
      sub.paymentStatus = 'CONFIRMED';
      sub.status = 'CONFIRMED';
      sub.events.push({ status: 'CONFIRMED', by: u.id, note: 'InstaPay payment confirmed' });
      await sub.save();
      await this.o.notify.notify(sub.customer, 'PAYMENT_CONFIRMED', { en: `Payment confirmed for ${sub.number}`, ar: `تم تأكيد الدفع للطلب ${sub.number}` }, `/account/orders/${sub.number.split('-')[0]}`, {
        body: { en: 'Your order is confirmed and will be prepared for shipping.', ar: 'تم تأكيد طلبك وسيتم تجهيزه للشحن.' },
      });
    } else if (action === 'reject') {
      const reason = Reason.parse(body).reason;
      const hours = await this.o.settings.get('instapayProofHours');
      proof.status = 'REJECTED';
      proof.reason = reason;
      sub.paymentStatus = 'REJECTED';
      sub.proofDeadline = addHours(new Date(), hours);
      sub.events.push({ status: 'PAYMENT_REJECTED', by: u.id, note: reason });
      await sub.save();
      await this.o.notify.notify(sub.customer, 'PAYMENT_REJECTED', { en: `Payment proof rejected for ${sub.number}`, ar: `تم رفض إثبات الدفع للطلب ${sub.number}` }, `/account/orders/${sub.number.split('-')[0]}`, {
        body: { en: `Reason: ${reason}. Upload a new proof within ${hours} hours or the order is cancelled.`, ar: `السبب: ${reason}. ارفع إثباتًا جديدًا خلال ${hours} ساعة وإلا سيتم إلغاء الطلب.` },
      });
    } else throw new BadRequestException();
    return sub;
  }

  @Post('orders/:id/cancel')
  async cancel(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(Reason)) b: { reason: string }) {
    const { sub } = await this.o.subForSeller(u.id, id);
    return this.o.cancel(sub, u.id, b.reason, 'seller');
  }

  /** COD delivery refused / failed: cancels, restocks and counts against the customer's COD eligibility. */
  @Post('orders/:id/failed-delivery')
  async failed(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(Reason)) b: { reason: string }) {
    const { sub } = await this.o.subForSeller(u.id, id);
    if (sub.status !== 'SHIPPED') throw new BadRequestException('Only shipped orders');
    sub.status = 'CANCELLED';
    sub.cancelReason = `Delivery failed: ${b.reason}`;
    sub.events.push({ status: 'CANCELLED', by: u.id, note: sub.cancelReason });
    await sub.save();
    await this.o.releaseStock(sub);
    if (sub.paymentMethod === 'COD') await this.o.users.updateOne({ _id: sub.customer }, { $inc: { codFailures: 1 } });
    await this.o.notify.notify(sub.customer, 'DELIVERY_FAILED', { en: `Delivery failed for ${sub.number}`, ar: `فشل توصيل الطلب ${sub.number}` }, `/account/orders/${sub.number.split('-')[0]}`);
    return sub;
  }

  /* returns */
  @Get('returns')
  async returns(@CurrentUser() u: AuthUser, @Query('status') status?: string) {
    const seller = await this.o.sellers.findOne({ user: u.id }).lean<any>();
    if (!seller) throw new ForbiddenException();
    return this.o.returns.find({ seller: seller._id, ...(status ? { status } : {}) }).sort({ createdAt: -1 }).populate('customer', 'name phone').populate('subOrder', 'number items paymentMethod address').lean();
  }

  @Post('returns/:id/:action')
  async returnAction(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('action') action: string, @Body() body: any) {
    const seller = await this.o.sellers.findOne({ user: u.id }).lean<any>();
    if (!seller) throw new ForbiddenException();
    const r = await this.o.returns.findOne({ _id: id, seller: seller._id });
    if (!r) throw new NotFoundException();
    const sub = await this.o.subs.findById(r.subOrder);
    const flow: Record<string, string> = { approve: 'REQUESTED', reject: 'REQUESTED', received: 'APPROVED', refunded: 'RECEIVED' };
    if (!Object.hasOwn(flow, action)) throw new BadRequestException();
    if (r.status !== flow[action]) throw new BadRequestException(`Cannot ${action} a return that is ${r.status}`);
    const link = `/account/orders/${sub.number.split('-')[0]}`;
    if (action === 'approve') {
      r.status = 'APPROVED';
    } else if (action === 'reject') {
      r.rejectReason = Reason.parse(body).reason;
      r.status = 'REJECTED';
      sub.status = 'DELIVERED';
    } else if (action === 'received') {
      r.status = 'RECEIVED';
      r.restock = body?.restock !== false;
    } else {
      if (body?.refundProof) {
        await this.o.files.assertOwned(body.refundProof, u.id);
        await this.o.files.share(body.refundProof, [r.customer]);
        r.refundProof = body.refundProof;
      }
      let refund = 0;
      for (const ri of r.items) {
        const it = sub.items.id(ri.item);
        it.returnedQty += ri.qty;
        refund += Math.round(it.unitPrice * ri.qty - (it.couponShare * ri.qty) / it.qty);
      }
      r.refundAmount = refund;
      r.status = 'REFUNDED';
      const fully = sub.items.every((i: any) => i.returnedQty >= i.qty);
      sub.status = fully ? 'RETURNED' : 'DELIVERED';
      sub.events.push({ status: fully ? 'RETURNED' : 'PARTIALLY_RETURNED', by: u.id });
    }
    r.events.push({ status: r.status, by: u.id, note: r.rejectReason });
    await r.save(); // first: a repeated click fails here, before stock or money moves twice
    if (sub.isModified()) await sub.save();
    if (action === 'received' && r.restock) await this.o.releaseStock(sub, r.items);
    if (action === 'refunded') await this.o.finance.onRefund(sub, r.items);
    const t: Record<string, { en: string; ar: string }> = {
      APPROVED: { en: 'Return approved', ar: 'تمت الموافقة على الإرجاع' },
      REJECTED: { en: 'Return rejected', ar: 'تم رفض الإرجاع' },
      RECEIVED: { en: 'Returned items received', ar: 'تم استلام المنتجات المرتجعة' },
      REFUNDED: { en: 'Refund completed', ar: 'تم رد المبلغ' },
    };
    await this.o.notify.notify(r.customer, 'RETURN_UPDATE', { en: `${t[r.status].en} · ${r.number}`, ar: `${t[r.status].ar} · ${r.number}` }, link, {
      body: {
        en: r.status === 'REJECTED' ? `Reason: ${r.rejectReason}. You can dispute this from your order page.` : r.status === 'REFUNDED' ? `Refunded: ${egp(r.refundAmount)}` : 'We will keep you updated.',
        ar: r.status === 'REJECTED' ? `السبب: ${r.rejectReason}. يمكنك الاعتراض من صفحة الطلب.` : r.status === 'REFUNDED' ? `المبلغ المرتجع: ${egp(r.refundAmount)}` : 'سنوافيك بالتحديثات.',
      },
    });
    return r;
  }

  @Get('dashboard')
  async dashboard(@CurrentUser() u: AuthUser) {
    const seller = await this.o.sellers.findOne({ user: u.id }).lean<any>();
    if (!seller) throw new ForbiddenException();
    const todayKey = cairoDay();
    const dayStart = cairoDayStart(todayKey);
    const monthStart = cairoDayStart(todayKey.slice(0, 8) + '01');
    const since30 = addDays(dayStart, -29);
    const live = { seller: seller._id, status: { $nin: ['CANCELLED', 'AWAITING_PAYMENT'] } };
    const sum = async (from: Date) =>
      (await this.o.subs.aggregate([{ $match: { ...live, createdAt: { $gte: from } } }, { $group: { _id: null, t: { $sum: '$itemsTotal' }, n: { $sum: 1 } } }]))[0] ?? { t: 0, n: 0 };
    const [today, month, newOrders, toShip, pendingReturns, proofs, chart, recent, balance, pendingProducts] = await Promise.all([
      sum(dayStart),
      sum(monthStart),
      this.o.subs.countDocuments({ seller: seller._id, status: 'PENDING' }),
      this.o.subs.countDocuments({ seller: seller._id, status: { $in: ['CONFIRMED', 'PROCESSING'] } }),
      this.o.returns.countDocuments({ seller: seller._id, status: { $in: ['REQUESTED', 'APPROVED', 'RECEIVED'] } }),
      this.o.subs.countDocuments({ seller: seller._id, status: 'AWAITING_PAYMENT', paymentStatus: 'PROOF_SUBMITTED' }),
      this.o.subs.aggregate([
        { $match: { ...live, createdAt: { $gte: since30 } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Africa/Cairo' } }, total: { $sum: '$itemsTotal' }, orders: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      this.o.subs.find({ seller: seller._id }).sort({ createdAt: -1 }).limit(8).populate('customer', 'name').lean(),
      this.o.finance.balance(seller._id),
      this.o.products.countDocuments({ seller: seller._id, status: 'PENDING' }),
    ]);
    return { seller, today, month, newOrders, toShip, pendingReturns, proofs, chart, recent, commissionDue: balance, pendingProducts };
  }
}

/* ═════════ Admin oversight ═════════ */
@Roles('ADMIN')
@Controller('admin')
export class AdminOrdersController {
  constructor(private readonly o: OrdersService) {}

  @AdminPerm('orders')
  @Get('orders')
  async list(@Query() q: any) {
    const { page, limit, skip } = paginate(q, 100);
    const f: any = {};
    if (q.status) f.status = q.status;
    if (q.seller) f.seller = q.seller;
    if (q.payment) f.paymentStatus = q.payment;
    if (q.q) f.number = { $regex: escapeRegex(q.q), $options: 'i' };
    const [items, total] = await Promise.all([
      this.o.subs.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('seller', 'storeName').populate('customer', 'name email').lean(),
      this.o.subs.countDocuments(f),
    ]);
    return { items, total, page, pages: Math.ceil(total / limit) };
  }

  @AdminPerm('orders')
  @Get('orders/:id')
  async one(@Param('id') id: string) {
    const sub = await this.o.subs.findById(id).populate('seller').populate('customer', 'name email phone codFailures').populate('events.by', 'name role').lean();
    if (!sub) throw new NotFoundException();
    const returns = await this.o.returns.find({ subOrder: id }).lean();
    return { ...sub, returns };
  }

  @AdminPerm('orders')
  @Post('orders/:id/note')
  async note(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(z.object({ note: z.string().min(1).max(1000) }))) b: any) {
    await this.o.subs.updateOne({ _id: id }, { $push: { events: { status: 'ADMIN_NOTE', by: u.id, note: b.note } } });
    return { ok: true };
  }

  @AdminPerm('orders')
  @Post('orders/:id/cancel')
  async cancel(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(Reason)) b: { reason: string }) {
    const sub = await this.o.subs.findById(id);
    if (!sub) throw new NotFoundException();
    return this.o.cancel(sub, u.id, b.reason, 'admin');
  }

  @AdminPerm('orders')
  @Get('returns')
  returns(@Query() q: any) {
    const f: any = {};
    if (q.flagged === 'true') f.flagged = true;
    if (q.status) f.status = q.status;
    return this.o.returns.find(f).sort({ flagged: -1, createdAt: -1 }).limit(300).populate('seller', 'storeName').populate('customer', 'name email').populate('subOrder', 'number items').lean();
  }

  @AdminPerm('orders')
  @Post('returns/:id/note')
  async returnNote(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(z.object({ note: z.string().min(1).max(1000), resolve: z.boolean().default(false) }))) b: any) {
    const r = await this.o.returns.findById(id);
    if (!r) throw new NotFoundException();
    r.adminNote = b.note;
    r.events.push({ status: 'ADMIN_NOTE', by: u.id, note: b.note });
    if (b.resolve) r.flagged = false;
    await r.save();
    const seller = await this.o.sellers.findById(r.seller).lean<any>();
    const t = { en: `OTD support note on return ${r.number}`, ar: `ملاحظة من دعم OTD على المرتجع ${r.number}` };
    const body = { body: { en: b.note, ar: b.note } };
    await this.o.notify.notify(r.customer, 'RETURN_ADMIN', t, '/account/returns', body);
    await this.o.notify.notify(seller.user, 'RETURN_ADMIN', t, '/seller/returns', body);
    return r;
  }

  @AdminPerm('products')
  @Get('reviews')
  reviews(@Query('hidden') hidden?: string) {
    return this.o.reviews.find(hidden ? { hidden: hidden === 'true' } : {}).sort({ createdAt: -1 }).limit(300).populate('product', 'title slug').populate('user', 'name').lean();
  }

  @AdminPerm('products')
  @Post('reviews/:id/visibility')
  async hideReview(@Param('id') id: string, @Body(new Zod(z.object({ hidden: z.boolean() }))) b: { hidden: boolean }) {
    const r = await this.o.reviews.findByIdAndUpdate(id, { hidden: b.hidden }, { returnDocument: 'after' });
    if (!r) throw new NotFoundException();
    await recomputeRatings(this.o, r.product, r.seller);
    return r;
  }
}

@Module({
  imports: [FinanceModule],
  providers: [OrdersService],
  controllers: [CustomerOrdersController, SellerOrdersController, AdminOrdersController],
  exports: [OrdersService],
})
export class OrdersModule {}
