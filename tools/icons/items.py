"""Все значки по порядку. Порядок ключей не менять: по нему лежит атлас"""
import importlib
ITEMS = {}
for f in ('i_menu', 'i_modes', 'i_shop', 'i_ups', 'i_tasks', 'i_sets'):
    try: ITEMS.update(importlib.import_module(f).M)
    except ModuleNotFoundError as e: print('пока нет', e.name)
