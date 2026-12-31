import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/localization/app_strings.dart';
import '../../../core/providers/app_provider.dart';
import '../../../core/widgets/app_bottom_nav.dart';
import '../../../core/widgets/language_toggle.dart';
import '../../../core/localization/app_i18n.dart';

/// Production-ready Profile tab view shared across Home & Business Dashboards.
class ProfileView extends StatelessWidget {
  final Color? accentColor;
  final VoidCallback? onLaunchPos;

  const ProfileView({
    super.key,
    this.accentColor,
    this.onLaunchPos,
  });

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'SP';
    if (parts.length == 1) return parts.first.substring(0, parts.first.length >= 2 ? 2 : 1).toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  String _businessLabel(String key, String locale) {
    switch (key.toLowerCase()) {
      case 'restaurant':
        return AppStrings.get('modules.restaurant_pos', locale);
      case 'pharmacy':
        return AppStrings.get('modules.pharmacy_pos', locale);
      case 'grocery':
        return AppStrings.get('modules.grocery_pos', locale);
      case 'wholesaler':
        return AppStrings.get('modules.wholesaler_pos', locale);
      case 'retail':
      default:
        return AppStrings.get('modules.fashion_retail', locale);
    }
  }

  Future<void> _confirmSignOut(BuildContext context, AppProvider app) async {
    final isDark = app.isDarkMode;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: isDark ? const Color(0xFF181C27) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          app.t('profile.sign_out_title', fallback: AppI18n.instance.tPhrase('Sign Out of SalePay?')),
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
        ),
        content: Text(
          app.t(
            'profile.sign_out_msg',
            fallback: AppI18n.instance.tPhrase('You will need to sign in again to access your POS workspace.'),
          ),
          style: TextStyle(
            fontSize: 13.5,
            color: isDark ? const Color(0xFF94A3B8) : const Color(0xFF475569),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(app.t('common.cancel', fallback: AppI18n.instance.tPhrase('Cancel'))),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFE11D48),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(app.t('profile.sign_out', fallback: AppI18n.instance.tPhrase('Sign Out'))),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      app.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final user = app.currentUser;
    final isDark = app.isDarkMode;
    final locale = app.locale;
    final accent = accentColor ?? const Color(0xFF0284C7);
    final accentDeep = Color.lerp(accent, const Color(0xFF0A1628), 0.38) ?? const Color(0xFF0369A1);

    final bgColor = isDark ? const Color(0xFF0B0D14) : const Color(0xFFF4F8FC);
    final cardBg = isDark ? const Color(0xFF151923) : Colors.white;
    final borderColor = isDark ? const Color(0xFF232838) : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? Colors.white : const Color(0xFF0F172A);
    final textSecondary = isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

    final userName = user?.name ?? AppI18n.instance.tPhrase('Store Manager');
    final userEmail = user?.email.isNotEmpty == true ? user!.email : 'manager@salepay.io';
    final userRole = user?.role ?? AppI18n.instance.tPhrase('Admin');
    final storeName = user?.tenantName ?? AppI18n.instance.tPhrase('SalePay Enterprise');
    final activeBiz = app.activeBusiness;
    final bizCount = user?.businessTypes.length ?? 1;

    return Container(
      color: bgColor,
      child: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.only(bottom: 24),
        child: Column(
          children: [
            // ── TOP IDENTITY HERO CARD ──
            Container(
              width: double.infinity,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [accentDeep, accent],
                ),
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(28),
                  bottomRight: Radius.circular(28),
                ),
                boxShadow: [
                  BoxShadow(
                    color: accent.withValues(alpha: 0.24),
                    blurRadius: 24,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 720),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                app.t('profile.title', fallback: AppI18n.instance.tPhrase('My Profile')),
                                style: const TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
                                  letterSpacing: -0.2,
                                ),
                              ),
                              const LanguageToggle(
                                onDarkBackground: true,
                                compact: true,
                              ),
                            ],
                          ),
                          const SizedBox(height: 18),
                          Row(
                            children: [
                              Container(
                                width: 60,
                                height: 60,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.18),
                                  borderRadius: BorderRadius.circular(18),
                                  border: Border.all(
                                    color: Colors.white.withValues(alpha: 0.35),
                                    width: 1.5,
                                  ),
                                ),
                                child: Text(
                                  _initials(userName),
                                  style: const TextStyle(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w900,
                                    color: Colors.white,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      userName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 19,
                                        fontWeight: FontWeight.w900,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      userEmail,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        color: Colors.white.withValues(alpha: 0.85),
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                    const SizedBox(height: 7),
                                    Wrap(
                                      spacing: 6,
                                      runSpacing: 4,
                                      children: [
                                        _HeroBadge(
                                          icon: Icons.verified_user_rounded,
                                          label: userRole,
                                        ),
                                        _HeroBadge(
                                          icon: Icons.storefront_rounded,
                                          label: storeName,
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),

            // ── BODY CONTENT ──
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 720),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // ── 3 QUICK METRIC CARDS ──
                      Row(
                        children: [
                          Expanded(
                            child: _MetricTile(
                              cardBg: cardBg,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              accent: accent,
                              icon: Icons.point_of_sale_rounded,
                              label: app.t('profile.active_terminal', fallback: AppI18n.instance.tPhrase('Active Terminal')),
                              value: _businessLabel(activeBiz, locale),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _MetricTile(
                              cardBg: cardBg,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              accent: const Color(0xFF10B981),
                              icon: Icons.cloud_done_rounded,
                              label: app.t('profile.cloud_status', fallback: AppI18n.instance.tPhrase('Cloud Sync')),
                              value: '${app.t('profile.online', fallback: AppI18n.instance.tPhrase('Active'))} · $bizCount',
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 16),

                      // ── QUICK LAUNCH POS CTA ──
                      Material(
                        color: Colors.transparent,
                        child: InkWell(
                          onTap: () {
                            if (onLaunchPos != null) {
                              onLaunchPos!();
                            } else {
                              openPosTerminal(context, activeBiz);
                            }
                          },
                          borderRadius: BorderRadius.circular(16),
                          child: Ink(
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                            decoration: BoxDecoration(
                              color: cardBg,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(color: accent.withValues(alpha: 0.35)),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 42,
                                  height: 42,
                                  decoration: BoxDecoration(
                                    color: accent.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Icon(Icons.point_of_sale_rounded, color: accent, size: 22),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        app.t('profile.open_pos', fallback: AppI18n.instance.tPhrase('Launch POS Register')),
                                        style: TextStyle(
                                          fontSize: 14.5,
                                          fontWeight: FontWeight.w800,
                                          color: textPrimary,
                                        ),
                                      ),
                                      Text(
                                        _businessLabel(activeBiz, locale),
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: textSecondary,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Icon(Icons.arrow_forward_ios_rounded, size: 15, color: accent),
                              ],
                            ),
                          ),
                        ),
                      ),

                      const SizedBox(height: 16),

                      // ── PREFERENCES CARD ──
                      _SectionCard(
                        title: app.t('profile.preferences', fallback: AppI18n.instance.tPhrase('Preferences')),
                        cardBg: cardBg,
                        borderColor: borderColor,
                        textSecondary: textSecondary,
                        children: [
                          // Dark Mode Toggle
                          ListTile(
                            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
                            leading: _LeadingIcon(
                              icon: isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                              color: isDark ? const Color(0xFFFBBF24) : accent,
                            ),
                            title: Text(
                              app.t(isDark ? 'settings.dark_mode' : 'settings.light_mode', fallback: AppI18n.instance.tPhrase('Appearance')),
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: textPrimary,
                              ),
                            ),
                            subtitle: Text(
                              app.t('settings.appearance', fallback: AppI18n.instance.tPhrase('Appearance')),
                              style: TextStyle(fontSize: 12, color: textSecondary),
                            ),
                            trailing: Switch.adaptive(
                              value: isDark,
                              activeTrackColor: accent,
                              onChanged: (_) => app.toggleTheme(),
                            ),
                          ),
                          Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),

                          // Language Selector (JSON-driven, international ready)
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    _LeadingIcon(icon: Icons.language_rounded, color: accent),
                                    const SizedBox(width: 12),
                                    Text(
                                      app.t('settings.language', fallback: AppI18n.instance.tPhrase('Language')),
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                        color: textPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                LanguageSelectorWrap(isDark: isDark),
                              ],
                            ),
                          ),

                          if (user != null && user.isMultiBusiness) ...[
                            Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),
                            ListTile(
                              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                              onTap: () => app.clearSelectedBusiness(),
                              leading: _LeadingIcon(
                                icon: Icons.swap_horiz_rounded,
                                color: const Color(0xFF0EA5E9),
                              ),
                              title: Text(
                                app.t('profile.switch_business', fallback: AppI18n.instance.tPhrase('Switch Business Terminal')),
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: textPrimary,
                                ),
                              ),
                              subtitle: Text(
                                app.t('profile.switch_business_sub', fallback: AppI18n.instance.tPhrase('Change active store vertical')),
                                style: TextStyle(fontSize: 12, color: textSecondary),
                              ),
                              trailing: Icon(Icons.chevron_right_rounded, color: textSecondary),
                            ),
                          ],
                        ],
                      ),

                      const SizedBox(height: 16),

                      // ── ACCOUNT DETAILS CARD ──
                      _SectionCard(
                        title: app.t('profile.account_info', fallback: AppI18n.instance.tPhrase('Account Information')),
                        cardBg: cardBg,
                        borderColor: borderColor,
                        textSecondary: textSecondary,
                        children: [
                          _InfoRow(
                            label: app.t('profile.store', fallback: AppI18n.instance.tPhrase('Store / Tenant')),
                            value: storeName,
                            textPrimary: textPrimary,
                            textSecondary: textSecondary,
                          ),
                          Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),
                          _InfoRow(
                            label: app.t('profile.email', fallback: AppI18n.instance.tPhrase('Email Address')),
                            value: userEmail,
                            textPrimary: textPrimary,
                            textSecondary: textSecondary,
                          ),
                          Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),
                          _InfoRow(
                            label: app.t('profile.role', fallback: AppI18n.instance.tPhrase('Role')),
                            value: userRole,
                            textPrimary: textPrimary,
                            textSecondary: textSecondary,
                          ),
                          Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),
                          _InfoRow(
                            label: app.t('profile.subscription_plan'),
                            value: user != null
                                ? '${user.planName} (${user.subscriptionStatus})'
                                : AppI18n.instance.tPhrase('Starter'),
                            textPrimary: textPrimary,
                            textSecondary: textSecondary,
                          ),
                          Divider(height: 1, color: borderColor, indent: 16, endIndent: 16),
                          _InfoRow(
                            label: app.t('settings.currency', fallback: AppI18n.instance.tPhrase('Currency')),
                            value: app.t('settings.currency_desc', fallback: 'Bangladeshi Taka (${AppStrings.currency})'),
                            textPrimary: textPrimary,
                            textSecondary: textSecondary,
                          ),
                        ],
                      ),

                      const SizedBox(height: 18),

                      // ── SIGN OUT BUTTON ──
                      SizedBox(
                        height: 50,
                        child: OutlinedButton.icon(
                          onPressed: () => _confirmSignOut(context, app),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFFE11D48),
                            backgroundColor: const Color(0xFFE11D48).withValues(alpha: isDark ? 0.12 : 0.05),
                            side: BorderSide(
                              color: const Color(0xFFE11D48).withValues(alpha: 0.35),
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                          ),
                          icon: const Icon(Icons.logout_rounded, size: 19),
                          label: Text(
                            app.t('profile.sign_out', fallback: AppI18n.instance.tPhrase('Sign Out')),
                            style: const TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HeroBadge extends StatelessWidget {
  final IconData icon;
  final String label;

  const _HeroBadge({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: Colors.white),
          const SizedBox(width: 4),
          Text(
            label,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ],
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  final Color cardBg;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color accent;
  final IconData icon;
  final String label;
  final String value;

  const _MetricTile({
    required this.cardBg,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.accent,
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, size: 19, color: accent),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: textPrimary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  final String title;
  final Color cardBg;
  final Color borderColor;
  final Color textSecondary;
  final List<Widget> children;

  const _SectionCard({
    required this.title,
    required this.cardBg,
    required this.borderColor,
    required this.textSecondary,
    required this.children,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(
            title.toUpperCase(),
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
              color: textSecondary,
            ),
          ),
        ),
        Material(
          color: cardBg,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: borderColor),
          ),
          child: Column(children: children),
        ),
      ],
    );
  }
}

class _LeadingIcon extends StatelessWidget {
  final IconData icon;
  final Color color;

  const _LeadingIcon({required this.icon, required this.color});

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(icon, size: 19, color: color),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  final Color textPrimary;
  final Color textSecondary;

  const _InfoRow({
    required this.label,
    required this.value,
    required this.textPrimary,
    required this.textSecondary,
  });

  @override
  Widget build(BuildContext context) {
    context.watch<AppProvider>();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: textSecondary,
            ),
          ),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
