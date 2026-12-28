import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Module, NotFoundException, Param, Patch, Post, Put, Res, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Throttle } from '@nestjs/throttler';
import * as argon2 from 'argon2';
import type { Response } from 'express';
import { Model } from 'mongoose';
import { z } from 'zod';
import { ACCESS_COOKIE, AuthUser, CurrentUser, Public, REFRESH_COOKIE } from '../common/auth';
import { Zod, zEgPhone, zId } from '../common/util';
import { FilesService } from './files';

const AddressDto = z.object({
  label: z.string().max(40).optional(),
  fullName: z.string().trim().min(2).max(80),
  phone: zEgPhone,
  governorate: zId,
  city: z.string().trim().min(1).max(80),
  area: z.string().max(80).default(''),
  street: z.string().trim().min(1).max(160),
  building: z.string().max(80).default(''),
  notes: z.string().max(300).default(''),
  isDefault: z.boolean().default(false),
});
const ProfileDto = z.object({ name: z.string().trim().min(2).max(80).optional(), phone: zEgPhone.optional(), locale: z.enum(['en', 'ar']).optional() });
const CartDto = z.object({ items: z.array(z.object({ product: zId, variant: zId, qty: z.number().int().min(1).max(20) })).max(100) });

@Controller('account')
export class AccountController {
  constructor(
    @InjectModel('User') private readonly users: Model<any>,
    @InjectModel('Governorate') private readonly govs: Model<any>,
    @InjectModel('Product') private readonly products: Model<any>,
    @InjectModel('Seller') private readonly sellers: Model<any>,
    @InjectModel('Order') private readonly orders: Model<any>,
    @InjectModel('SubOrder') private readonly subs: Model<any>,
    @InjectModel('Return') private readonly returns: Model<any>,
    @InjectModel('Notification') private readonly notifications: Model<any>,
    @InjectModel('Mail') private readonly mails: Model<any>,
    private readonly files: FilesService,
  ) {}

  /**
   * Deletes a customer's account at their own request. What identifies them is erased; past orders
   * stay, without name, phone or street, because the brands' books and invoices depend on them.
   */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Delete()
  async remove(@CurrentUser() u: AuthUser, @Body(new Zod(z.object({ password: z.string().min(1).max(200) }))) b: { password: string }, @Res({ passthrough: true }) res: Response) {
    const user = await this.users.findById(u.id);
    if (!user || user.deletedAt) throw new UnauthorizedException();
    if (user.role !== 'CUSTOMER') throw new ForbiddenException('Brand and admin accounts are closed by OTD. Please contact us.');
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, b.password))) throw new BadRequestException('Current password is wrong');

    // Blocked first, so no order can be placed between the check and the erasure.
    const wasBlocked = user.blockedAt ?? null;
    await this.users.updateOne({ _id: user._id }, { blockedAt: new Date() });
    const [openOrder, openReturn] = await Promise.all([
      this.subs.exists({ customer: user._id, status: { $in: ['AWAITING_PAYMENT', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'RETURN_REQUESTED'] } }),
      this.returns.exists({ customer: user._id, status: { $in: ['REQUESTED', 'APPROVED', 'RECEIVED'] } }),
    ]);
    if (openOrder || openReturn) {
      await this.users.updateOne({ _id: user._id }, { blockedAt: wasBlocked });
      throw new BadRequestException('You still have an order or return in progress. Delete your account once it is finished or cancelled.');
    }

    try {
      // An application that never became a brand goes too, with its ID documents.
      const application = await this.sellers.findOneAndDelete({ user: user._id, status: { $in: ['PENDING', 'REJECTED'] } }).lean<any>();
      if (application) await this.files.erase([application.nationalIdFile, application.commercialRegisterFile]).catch(() => undefined);

      const personal = { 'address.label': 1, 'address.fullName': 1, 'address.phone': 1, 'address.area': 1, 'address.street': 1, 'address.building': 1, 'address.notes': 1 };
      await Promise.all([
        this.orders.updateMany({ customer: user._id }, { $unset: personal }),
        this.subs.updateMany({ customer: user._id }, { $unset: personal }),
        this.returns.updateMany({ customer: user._id }, { $unset: { details: 1 } }),
        this.notifications.deleteMany({ user: user._id }),
        this.mails.deleteMany({ to: user.email }),
      ]);
      // Last, so that a failure above can be tried again with the same password.
      await this.users.updateOne(
        { _id: user._id },
        {
          $set: { name: 'Deleted account', email: `deleted-${user._id}@deleted.invalid`, deletedAt: new Date(), refreshHashes: [], addresses: [], wishlist: [], cart: [] },
          $unset: { phone: 1, passwordHash: 1, emailVerifiedAt: 1, verifyToken: 1, resetToken: 1, resetExpires: 1 },
        },
      );
    } catch (e) {
      await this.users.updateOne({ _id: user._id, deletedAt: null }, { blockedAt: wasBlocked });
      throw e;
    }
    res.clearCookie(ACCESS_COOKIE, { path: '/' });
    res.clearCookie(REFRESH_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Patch('profile')
  async profile(@CurrentUser() u: AuthUser, @Body(new Zod(ProfileDto)) b: z.infer<typeof ProfileDto>) {
    if (b.phone && (await this.users.exists({ phone: b.phone, _id: { $ne: u.id } }))) throw new BadRequestException('Phone already used');
    await this.users.updateOne({ _id: u.id, deletedAt: null }, b);
    return { ok: true };
  }

  /* addresses */
  @Get('addresses')
  async addresses(@CurrentUser() u: AuthUser) {
    const user = await this.users.findById(u.id).select('addresses').populate('addresses.governorate', 'name').lean<any>();
    return user?.addresses ?? [];
  }

  @Post('addresses')
  async addAddress(@CurrentUser() u: AuthUser, @Body(new Zod(AddressDto)) b: z.infer<typeof AddressDto>) {
    if (!(await this.govs.exists({ _id: b.governorate, active: true }))) throw new BadRequestException('We do not deliver to this governorate yet');
    const user = await this.users.findById(u.id);
    if (!user || user.deletedAt) throw new UnauthorizedException();
    if (user.addresses.length >= 10) throw new BadRequestException('Maximum 10 addresses');
    if (b.isDefault || !user.addresses.length) user.addresses.forEach((a: any) => (a.isDefault = false));
    user.addresses.push({ ...b, isDefault: b.isDefault || !user.addresses.length });
    await user.save();
    return user.addresses[user.addresses.length - 1];
  }

  @Put('addresses/:id')
  async updateAddress(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body(new Zod(AddressDto)) b: z.infer<typeof AddressDto>) {
    const user = await this.users.findById(u.id);
    const a = user.addresses.id(id);
    if (!a) throw new NotFoundException();
    if (String(a.governorate) !== b.governorate && !(await this.govs.exists({ _id: b.governorate, active: true }))) {
      throw new BadRequestException('We do not deliver to this governorate yet');
    }
    if (b.isDefault) user.addresses.forEach((x: any) => (x.isDefault = false));
    // Unticking "default" on the default address keeps it default: checkout preselects one.
    Object.assign(a, { ...b, isDefault: b.isDefault || a.isDefault });
    await user.save();
    return a;
  }

  @Delete('addresses/:id')
  async deleteAddress(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    const user = await this.users.findById(u.id);
    const wasDefault = user.addresses.id(id)?.isDefault;
    user.addresses.pull(id);
    if (wasDefault && user.addresses[0]) user.addresses[0].isDefault = true;
    await user.save();
    return { ok: true };
  }

  /* wishlist */
  @Get('wishlist')
  async wishlist(@CurrentUser() u: AuthUser) {
    const user = await this.users
      .findById(u.id)
      .select('wishlist')
      .populate({ path: 'wishlist', match: { status: 'LIVE', sellerActive: true }, populate: { path: 'seller', select: 'storeName slug' } })
      .lean<any>();
    return (user?.wishlist ?? []).filter(Boolean);
  }

  @Get('wishlist/ids')
  async wishlistIds(@CurrentUser() u: AuthUser) {
    const user = await this.users.findById(u.id).select('wishlist').lean<any>();
    return (user?.wishlist ?? []).map(String);
  }

  @Post('wishlist/:productId')
  async addWish(@CurrentUser() u: AuthUser, @Param('productId') pid: string) {
    if (!(await this.products.exists({ _id: pid, status: 'LIVE', sellerActive: true }))) throw new NotFoundException();
    await this.users.updateOne({ _id: u.id }, { $addToSet: { wishlist: pid } });
    return { ok: true };
  }

  @Delete('wishlist/:productId')
  async removeWish(@CurrentUser() u: AuthUser, @Param('productId') pid: string) {
    await this.users.updateOne({ _id: u.id }, { $pull: { wishlist: pid } });
    return { ok: true };
  }

  /* saved cart (logged-in users) */
  @Get('cart')
  async cart(@CurrentUser() u: AuthUser) {
    const user = await this.users.findById(u.id).select('cart').lean<any>();
    return (user?.cart ?? []).map((c: any) => ({ product: String(c.product), variant: String(c.variant), qty: c.qty }));
  }

  @Put('cart')
  async saveCart(@CurrentUser() u: AuthUser, @Body(new Zod(CartDto)) b: z.infer<typeof CartDto>) {
    await this.users.updateOne({ _id: u.id }, { cart: b.items });
    return { ok: true };
  }
}

@Controller('geo')
export class GeoController {
  constructor(@InjectModel('Governorate') private readonly govs: Model<any>) {}

  @Public()
  @Get('governorates')
  list() {
    return this.govs.find({ active: true }).sort({ sort: 1 }).lean();
  }
}

@Module({ controllers: [AccountController, GeoController] })
export class AccountModule {}
