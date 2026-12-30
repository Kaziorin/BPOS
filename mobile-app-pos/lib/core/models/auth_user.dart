class AuthUser {
  final String id;
  final String name;
  final String email;
  final String token;
  final String tenantId;
  final String tenantName;
  final String currencyCode;
  final String role;
  final List<String> businessTypes;
  final bool isSuperAdmin;
  final String planCode;
  final String planName;
  final String subscriptionStatus;
  final bool isSubscriptionExpired;
  final bool hasMobileAccess;
  final String? mobileBlockCode;
  final String? mobileBlockReason;
  final List<String> enabledModules;

  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    required this.token,
    required this.tenantId,
    required this.tenantName,
    this.currencyCode = 'BDT',
    required this.role,
    required this.businessTypes,
    this.isSuperAdmin = false,
    this.planCode = 'STARTER',
    this.planName = 'Starter',
    this.subscriptionStatus = 'ACTIVE',
    this.isSubscriptionExpired = false,
    this.hasMobileAccess = false,
    this.mobileBlockCode,
    this.mobileBlockReason,
    this.enabledModules = const [],
  });

  bool get isMultiBusiness => businessTypes.length > 1;
  bool get isSingleBusiness => businessTypes.length == 1;
  String get primaryBusiness =>
      businessTypes.isNotEmpty ? businessTypes.first : 'restaurant';

  AuthUser copyWith({
    String? id,
    String? name,
    String? email,
    String? token,
    String? tenantId,
    String? tenantName,
    String? currencyCode,
    String? role,
    List<String>? businessTypes,
    bool? isSuperAdmin,
    String? planCode,
    String? planName,
    String? subscriptionStatus,
    bool? isSubscriptionExpired,
    bool? hasMobileAccess,
    String? mobileBlockCode,
    String? mobileBlockReason,
    List<String>? enabledModules,
  }) {
    return AuthUser(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      token: token ?? this.token,
      tenantId: tenantId ?? this.tenantId,
      tenantName: tenantName ?? this.tenantName,
      currencyCode: currencyCode ?? this.currencyCode,
      role: role ?? this.role,
      businessTypes: businessTypes ?? this.businessTypes,
      isSuperAdmin: isSuperAdmin ?? this.isSuperAdmin,
      planCode: planCode ?? this.planCode,
      planName: planName ?? this.planName,
      subscriptionStatus: subscriptionStatus ?? this.subscriptionStatus,
      isSubscriptionExpired: isSubscriptionExpired ?? this.isSubscriptionExpired,
      hasMobileAccess: hasMobileAccess ?? this.hasMobileAccess,
      mobileBlockCode: mobileBlockCode ?? this.mobileBlockCode,
      mobileBlockReason: mobileBlockReason ?? this.mobileBlockReason,
      enabledModules: enabledModules ?? this.enabledModules,
    );
  }

  factory AuthUser.fromJson(Map<String, dynamic> json, {String? token}) {
    final user = json['user'] is Map<String, dynamic>
        ? json['user'] as Map<String, dynamic>
        : json;
    final tenant = json['tenant'] is Map<String, dynamic>
        ? json['tenant'] as Map<String, dynamic>
        : <String, dynamic>{};
    final subscription = json['subscription'] is Map<String, dynamic>
        ? json['subscription'] as Map<String, dynamic>
        : <String, dynamic>{};

    final rawToken = token ?? json['token'] as String? ?? '';
    final roleName = (user['roleName'] ?? user['role'] ?? 'Admin').toString();
    final userEmail = (user['email'] ?? '').toString().toLowerCase().trim();
    final roleLower = roleName.toLowerCase().trim();
    final superAdmin = user['isSuperAdmin'] == true ||
        json['isSuperAdmin'] == true ||
        roleLower == 'super admin' ||
        roleLower == 'superadmin' ||
        roleLower == 'system admin' ||
        roleLower == 'super administrator' ||
        userEmail == 'admin@gmail.com';

    final rawBiz = (user['businessType'] ??
            tenant['businessType'] ??
            subscription['businessType'] ??
            '')
        .toString()
        .toUpperCase()
        .trim();

    String normalizeBiz(String b) {
      final s = b.toLowerCase().trim();
      if (s.contains('restaurant')) return 'restaurant';
      if (s.contains('pharma')) return 'pharmacy';
      if (s.contains('groc')) return 'grocery';
      if (s.contains('whole') || s.contains('b2b')) return 'wholesaler';
      if (s.contains('retail')) return 'retail';
      return 'restaurant';
    }

    List<String> list = [];
    if (json['businessTypes'] is List &&
        (json['businessTypes'] as List).isNotEmpty) {
      list = (json['businessTypes'] as List).map((e) => e.toString()).toList();
    } else if (superAdmin) {
      list = ['restaurant', 'pharmacy', 'grocery', 'wholesaler', 'retail'];
    } else if (rawBiz.isNotEmpty) {
      list = [normalizeBiz(rawBiz)];
    } else {
      list = ['restaurant'];
    }

    final rawMods = subscription['enabledModules'] ?? json['enabledModules'];
    final enabledModules = rawMods is List
        ? rawMods.map((e) => e.toString().toLowerCase().trim()).toList()
        : <String>[];

    final subStatus = (subscription['status'] ??
            json['subscriptionStatus'] ??
            'ACTIVE')
        .toString()
        .toUpperCase()
        .trim();
    final isExpired = subscription['isExpired'] == true ||
        json['isSubscriptionExpired'] == true ||
        subStatus == 'EXPIRED';

    bool mobileAccess;
    if (superAdmin) {
      mobileAccess = true;
    } else if (json['hasMobileAccess'] is bool) {
      mobileAccess = json['hasMobileAccess'] as bool;
    } else if (user['hasMobileAccess'] is bool) {
      mobileAccess = user['hasMobileAccess'] as bool;
    } else {
      final activeSub = !isExpired &&
          (subStatus == 'ACTIVE' ||
              subStatus == 'TRIAL' ||
              subStatus == 'TRIALING');
      mobileAccess = activeSub &&
          enabledModules.any(
            (m) => m == 'mobile_pos' || m == 'mobile_app' || m == 'mobile',
          );
    }

    return AuthUser(
      id: (user['id'] ?? json['id'])?.toString() ?? 'usr_1',
      name: (user['name'] ?? json['name'])?.toString() ?? 'Store Manager',
      email: userEmail.isNotEmpty
          ? userEmail
          : (json['email'] ?? '').toString(),
      token: rawToken.isNotEmpty ? rawToken : (json['token'] ?? '').toString(),
      tenantId:
          (tenant['id'] ?? user['tenantId'] ?? json['tenantId'])?.toString() ??
          '',
      tenantName:
          (tenant['name'] ?? user['tenantName'] ?? json['tenantName'])
              ?.toString() ??
          'SalePay POS',
      currencyCode:
          (tenant['currency'] ?? user['currencyCode'] ?? user['currency'] ?? json['currencyCode'] ?? 'BDT')
              .toString()
              .trim()
              .toUpperCase(),
      role: roleName,
      businessTypes: list,
      isSuperAdmin: superAdmin,
      planCode: (subscription['planCode'] ?? json['planCode'] ?? 'STARTER')
          .toString(),
      planName: (subscription['planName'] ?? json['planName'] ?? 'Starter')
          .toString(),
      subscriptionStatus: subStatus,
      isSubscriptionExpired: isExpired,
      hasMobileAccess: mobileAccess,
      mobileBlockCode:
          (json['mobileBlockCode'] ?? user['mobileBlockCode'])?.toString(),
      mobileBlockReason:
          (json['mobileBlockReason'] ?? user['mobileBlockReason'])?.toString(),
      enabledModules: enabledModules,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'email': email,
    'token': token,
    'tenantId': tenantId,
    'tenantName': tenantName,
    'currencyCode': currencyCode,
    'role': role,
    'businessTypes': businessTypes,
    'isSuperAdmin': isSuperAdmin,
    'planCode': planCode,
    'planName': planName,
    'subscriptionStatus': subscriptionStatus,
    'isSubscriptionExpired': isSubscriptionExpired,
    'hasMobileAccess': hasMobileAccess,
    'mobileBlockCode': mobileBlockCode,
    'mobileBlockReason': mobileBlockReason,
    'enabledModules': enabledModules,
  };
}
