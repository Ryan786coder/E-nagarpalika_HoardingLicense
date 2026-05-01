# Copyright (c) 2026, SRIT and contributors
# For license information, please see license.txt

import frappe
import os
import shutil
from frappe.model.document import Document


class MVFileToFolder(Document):
    
    def db_insert(self, *args, **kwargs):
        pass

    def load_from_db(self):
        super(Document, self).__init__({"name": frappe.generate_hash(length=8)})

    def db_update(self):
        pass

    @staticmethod
    def get_list(args):
        pass

    @staticmethod
    def get_count(args):
        pass

    @staticmethod
    def get_stats(args):
        pass

    def before_save(self):
        if not self.attachment or not self.path_to_move:
            return

        site_path = frappe.get_site_path()

        src_path = os.path.join(site_path, self.attachment.lstrip("/"))
        dest_dir = os.path.join(site_path, self.path_to_move.lstrip("/"))

        if not os.path.exists(src_path):
            frappe.throw(f"Source file not found: {self.attachment}")

        os.makedirs(dest_dir, exist_ok=True)

        filename = os.path.basename(src_path)
        dest_path = os.path.join(dest_dir, filename)

        shutil.move(src_path, dest_path)

        self.attachment = os.path.join(self.path_to_move, filename)

