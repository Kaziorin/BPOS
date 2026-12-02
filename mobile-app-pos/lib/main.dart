import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import 'core/localization/app_i18n.dart';
import 'core/theme/app_theme.dart';
import 'core/providers/app_provider.dart';
import 'core/providers/pos_provider.dart';
import 'features/retail_pos/providers/retail_provider.dart';
import 'features/wholesaler_pos/providers/wholesaler_provider.dart';
import 'features/pharmacy_pos/providers/pharmacy_provider.dart';
import 'features/grocery_pos/providers/grocery_provider.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/sales_orders/screens/sales_orders_screen.dart';
import 'features/home/screens/business_selection_screen.dart';

class AppScrollBehavior extends MaterialScrollBehavior {
  const AppScrollBehavior();

  @override
  Set<PointerDeviceKind> get dragDevices => {
        PointerDeviceKind.touch,
        PointerDeviceKind.mouse,
        PointerDeviceKind.trackpad,
        PointerDeviceKind.stylus,
      };
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await AppI18n.instance.init();
  final appProvider = AppProvider();
  await appProvider.init();
  runApp(ZestBiteApp(appProvider: appProvider));
}

class ZestBiteApp extends StatelessWidget {
  final AppProvider appProvider;
  const ZestBiteApp({super.key, required this.appProvider});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: appProvider),
        ChangeNotifierProxyProvider<AppProvider, POSProvider>(
          create: (_) => POSProvider(),
          update: (_, app, pos) => (pos ?? POSProvider())
            ..syncSession(app.currentUser, activeBusiness: app.activeBusiness),
        ),
        ChangeNotifierProxyProvider<AppProvider, RetailProvider>(
          create: (_) => RetailProvider(),
          update: (_, app, retail) => (retail ?? RetailProvider())
            ..syncSession(app.currentUser, activeBusiness: app.activeBusiness),
        ),
        ChangeNotifierProxyProvider<AppProvider, WholesalerProvider>(
          create: (_) => WholesalerProvider(),
          update: (_, app, wholesaler) => (wholesaler ?? WholesalerProvider())
            ..syncSession(app.currentUser, activeBusiness: app.activeBusiness),
        ),
        ChangeNotifierProxyProvider<AppProvider, PharmacyProvider>(
          create: (_) => PharmacyProvider(),
          update: (_, app, pharmacy) => (pharmacy ?? PharmacyProvider())
            ..syncSession(app.currentUser, activeBusiness: app.activeBusiness),
        ),
        ChangeNotifierProxyProvider<AppProvider, GroceryProvider>(
          create: (_) => GroceryProvider(),
          update: (_, app, grocery) => (grocery ?? GroceryProvider())
            ..syncSession(app.currentUser, activeBusiness: app.activeBusiness),
        ),
      ],
      child: Consumer<AppProvider>(
        builder: (context, appProvider, _) {
          return MaterialApp(
            title: 'SalePay',
            debugShowCheckedModeBanner: false,
            scrollBehavior: const AppScrollBehavior(),
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: appProvider.isDarkMode ? ThemeMode.dark : ThemeMode.light,
            locale: Locale(appProvider.locale),
            supportedLocales: AppLocales.flutterLocales,
            localizationsDelegates: const [
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            builder: (context, child) {
              return Directionality(
                textDirection: appProvider.textDirection,
                child: child ?? const SizedBox.shrink(),
              );
            },
            home: _resolveRootScreen(appProvider),
          );
        },
      ),
    );
  }

  Widget _resolveRootScreen(AppProvider appProvider) {
    // 1. Not logged in -> Show Login Screen
    if (!appProvider.isAuthenticated) {
      return const LoginScreen();
    }

    // 2. Logged in, but subscription does not grant Mobile POS access -> Block Gate
    if (!appProvider.hasMobileAccess) {
      return _MobileAccessBlockedScreen(appProvider: appProvider);
    }

    // 3. Logged in with Mobile POS access and has an active selected business ->
    // Keyed by tenantId + userId + activeBusiness so user switches never leak state
    if (appProvider.selectedBusiness != null) {
      final user = appProvider.currentUser;
      return BusinessSalesOrdersScreen(
        key: ValueKey('orders_${user?.tenantId}_${user?.id}_${appProvider.activeBusiness}'),
        businessType: appProvider.activeBusiness,
      );
    }

    // 4. Multi-business account without active selection -> Show Business Selector
    return const BusinessSelectionScreen();
  }
}

class _MobileAccessBlockedScreen extends StatelessWidget {
  final AppProvider appProvider;
  const _MobileAccessBlockedScreen({required this.appProvider});

  @override
  Widget build(BuildContext context) {
    final user = appProvider.currentUser;
    final isBn = appProvider.locale == 'bn';
    final reason = (user?.mobileBlockReason ?? '').trim().isNotEmpty
        ? user!.mobileBlockReason!
        : (isBn
            ? 'আপনার বর্তমান সাবস্ক্রিপশন প্ল্যানে মোবাইল POS অ্যাপ অ্যাক্সেস চালু নেই। ওয়েব পোর্টালের Subscription & Add-ons থেকে Mobile POS অ্যাক্টিভ করুন।'
            : 'Your current subscription does not include Mobile POS App access. Please activate the Mobile POS add-on from Subscription & Add-ons on the Web portal.');

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Container(
                padding: const EdgeInsets.all(28),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.06),
                      blurRadius: 24,
                      offset: const Offset(0, 10),
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: const BoxDecoration(
                        color: Color(0xFFFFF1F2),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.lock_person_rounded,
                        size: 40,
                        color: Color(0xFFE11D48),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      isBn ? 'মোবাইল অ্যাপ অ্যাক্সেস বন্ধ আছে' : 'Mobile App Access Locked',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (user != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          '${user.tenantName} • ${user.planName} (${user.subscriptionStatus})',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF475569),
                          ),
                        ),
                      ),
                    const SizedBox(height: 14),
                    Text(
                      reason,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 13.5,
                        height: 1.5,
                        color: Color(0xFF475569),
                      ),
                    ),
                    const SizedBox(height: 24),
                    SizedBox(
                      width: double.infinity,
                      height: 44,
                      child: ElevatedButton.icon(
                        onPressed: appProvider.isRefreshingSession
                            ? null
                            : () => appProvider.refreshSession(),
                        icon: appProvider.isRefreshingSession
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.refresh_rounded, size: 18),
                        label: Text(
                          isBn ? 'সাবস্ক্রিপশন পুনরায় যাচাই করুন' : 'Re-check Subscription',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF0284C7),
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      height: 42,
                      child: OutlinedButton.icon(
                        onPressed: appProvider.logout,
                        icon: const Icon(Icons.logout_rounded, size: 18),
                        label: Text(isBn ? 'অন্য অ্যাকাউন্টে লগইন করুন' : 'Sign Out'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFFE11D48),
                          side: const BorderSide(color: Color(0xFFFECDD3)),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
