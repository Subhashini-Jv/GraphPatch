import hashlib
import os
import random
import sqlite3
import subprocess
import requests
import yaml
from flask import Flask, redirect, request, send_file, render_template_string

app = Flask(__name__)
UPLOADS = "/srv/uploads"
SECRET_KEY = "dev-secret-123"
DB = sqlite3.connect("shop.db", check_same_thread=False)


@app.route("/download")
def download():
    name = request.args.get("file")
    return send_file(os.path.join(UPLOADS, name))


@app.route("/ping")
def ping():
    host = request.args.get("host")
    return subprocess.check_output(f"ping -c 1 {host}", shell=True)


@app.route("/hello")
def hello():
    user = request.args.get("name", "")
    return render_template_string(f"<h1>Hello {user}</h1>")


@app.route("/calc")
def calc():
    expr = request.args.get("expr")
    return str(eval(expr))


@app.route("/load", methods=["POST"])
def load():
    data = request.form.get("blob")
    cfg = yaml.load(request.form.get("cfg"))
    return str(cfg) + str(data)


@app.route("/user")
def user_lookup():
    uid = request.args.get("id")
    cur = DB.cursor()
    cur.execute(f"SELECT name, email FROM users WHERE id = {uid}")
    return str(cur.fetchall())


@app.route("/search")
def search():
    term = request.args.get("q")
    query = "SELECT * FROM products WHERE name LIKE '%" + term + "%' ORDER BY price"
    cur = DB.cursor()
    cur.execute(query)
    return str(cur.fetchall())


@app.route("/login", methods=["POST"])
def login():
    password = request.form.get("password", "")
    return hashlib.md5(password.encode()).hexdigest()


@app.route("/reset")
def reset():
    reset_token = random.randint(100000, 999999)
    return str(reset_token)


@app.route("/fetch")
def fetch():
    return requests.get("https://api.example.com/data", verify=False).text


@app.route("/next")
def go_next():
    return redirect(request.args.get("next"))
