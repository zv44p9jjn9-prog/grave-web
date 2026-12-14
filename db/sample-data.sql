-- Optional made-up records for a demonstration. Run once, after schema.sql.
insert or ignore into grave_management (id, plot_no, section, occupant, birth_date, death_date, burial_date, status) values
 (1,'A-01','A','Margaret Ellis','1938-04-12','2019-11-03','2019-11-08','occupied'),
 (2,'A-02','A','Thomas Becker','1945-09-30','2022-02-14','2022-02-19','occupied'),
 (3,'A-03','A',null,null,null,null,'available'),
 (4,'B-01','B','Claire Dubois','1951-01-22','2024-06-09','2024-06-15','occupied'),
 (5,'B-02','B',null,null,null,null,'reserved'),
 (6,'B-03','B',null,null,null,null,'available');
insert or ignore into qr_management (qr_id, linked_plot, link) values
 ('QR-0001',1,'grave://qr/QR-0001'), ('QR-0002',2,'grave://qr/QR-0002');
insert or ignore into feedback_management (id, name, email, message, rating) values
 (1,'Emma Clarke','emma@example.com','The map made it easy to find my grandmother.',5),
 (2,'Lucas Meyer','lucas@example.com','Please add more benches near section B.',4);
insert or ignore into announcement_management (id, title, body, category, pinned, status, author) values
 (1,'Spring clean-up day','Volunteers meet at the main gate at 9 AM.','Event',1,'published','Office');
insert or ignore into cemetery_info (id, name, address) values (1,'GRAVE Memorial Park','12 Oak Hill Road, Portland, OR');
