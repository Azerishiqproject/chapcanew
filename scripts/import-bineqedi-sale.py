"""Rebuild Binəqədi from the supplied PDF: python scripts/import-bineqedi-sale.py"""
from sale_list_import import import_sale_list


if __name__ == "__main__":
    import_sale_list(
        "bineqedi-sale-839.pdf", "300019", 839, 22,
        "Binəqədi YK - satışa çıxarılan 839 mənzil",
    )
