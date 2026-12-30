import '../../../core/localization/app_i18n.dart';

class GroceryProduct {
  final String id;
  final String name;
  final String nameBn;
  final Map<String, String> localizedNames;
  final String unit;
  final String unitBn;
  final Map<String, String> localizedUnits;
  final double price;
  final String category;
  final String imageUrl;
  final String emoji;
  final ColorHint colorHint;
  final double? offerPercent;
  final int stock;
  final String barcode;
  final String sku;
  final bool trackInventory;

  const GroceryProduct({
    required this.id,
    required this.name,
    this.nameBn = '',
    this.localizedNames = const {},
    required this.unit,
    this.unitBn = '',
    this.localizedUnits = const {},
    required this.price,
    required this.category,
    required this.imageUrl,
    required this.emoji,
    this.colorHint = ColorHint.green,
    this.offerPercent,
    this.stock = 100,
    this.barcode = '',
    this.sku = '',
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

enum ColorHint { green, red, yellow, orange, brown, blue, purple, teal }
