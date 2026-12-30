import '../../../core/localization/app_i18n.dart';

class RetailProduct {
  final String id;
  final String name;
  final String nameBn;
  final Map<String, String> localizedNames;
  final String unit;
  final String unitBn;
  final Map<String, String> localizedUnits;
  final double price;
  final double costPrice;
  final int stock;
  final String category;
  final String sku;
  final String barcode;
  final String imageUrl;
  final bool isActive;
  final bool trackInventory;

  const RetailProduct({
    required this.id,
    required this.name,
    this.nameBn = '',
    this.localizedNames = const {},
    required this.unit,
    this.unitBn = '',
    this.localizedUnits = const {},
    required this.price,
    required this.costPrice,
    required this.stock,
    required this.category,
    required this.sku,
    required this.barcode,
    required this.imageUrl,
    this.isActive = true,
    this.trackInventory = true,
  });

  String localizedName(String locale) => AppI18n.instance.resolveEntityName(
        name,
        locale,
        nameBn: nameBn,
        localizedNames: localizedNames,
      );

  String localizedUnit(String locale) => AppI18n.instance.resolveEntityName(
        unit,
        locale,
        nameBn: unitBn,
        localizedNames: localizedUnits,
      );
}
