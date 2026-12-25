# Gunicorn reads this file by itself. One slow request must not hold up everyone else.
threads = 8
timeout = 120
