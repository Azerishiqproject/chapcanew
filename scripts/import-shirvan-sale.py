"""Rebuild Şirvan from the supplied PDF: python scripts/import-shirvan-sale.py"""
from sale_list_import import import_sale_list


if __name__ == "__main__":
    import_sale_list(
        "shirvan-sale-201.pdf", "300015", 201, 17,
        "Şirvan YK - satışa çıxarılan 201 mənzil",
    )
