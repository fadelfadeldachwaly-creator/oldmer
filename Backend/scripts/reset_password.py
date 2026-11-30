#!/usr/bin/env python3
"""Show or reset the login passwords for Our Little World.

  python3 Backend/scripts/reset_password.py                       -> lists the accounts and their passwords
  python3 Backend/scripts/reset_password.py fadel.dachwaly@icloud.com NewPassword1   -> sets a new password
  python3 Backend/scripts/reset_password.py --forget fadel.dachwaly@icloud.com        -> removes the account (create it again on the login screen)

Stop and start the server afterwards. Passwords are stored readable on purpose.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, '..', '..', 'Database', 'passwords', 'accounts.json')
FILE = os.path.normpath(FILE)

def load():
    try:
        with open(FILE, encoding='utf8') as f:
            return json.load(f)
    except FileNotFoundError:
        return {'accounts': []}

def save(d):
    os.makedirs(os.path.dirname(FILE), exist_ok=True)
    with open(FILE, 'w', encoding='utf8') as f:
        json.dump(d, f, indent=2, ensure_ascii=False)
        f.write('\n')

def main(argv):
    d = load()
    accounts = d.setdefault('accounts', [])
    if not argv:
        if not accounts:
            print('No accounts yet. Create them on the login screen.')
        for a in accounts:
            print(f"{a['email']}  password: {a.get('password')}  verified: {a.get('verified')}")
        return 0
    if argv[0] == '--forget' and len(argv) == 2:
        email = argv[1].strip().lower()
        d['accounts'] = [a for a in accounts if a['email'] != email]
        save(d); print('Removed', email, '. Create the account again on the login screen.'); return 0
    if len(argv) == 2:
        email, pw = argv[0].strip().lower(), argv[1]
        if len(pw) < 6:
            print('Password must be at least 6 characters.'); return 1
        for a in accounts:
            if a['email'] == email:
                a['password'] = pw; a['verified'] = True; save(d); print('Password changed for', email); return 0
        print('No account for', email, '. Just create it on the login screen.'); return 1
    print(__doc__); return 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
