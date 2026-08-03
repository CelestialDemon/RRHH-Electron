Imports System.Windows.Forms.VisualStyles.VisualStyleElement
Imports MySql.Data.MySqlClient
Imports Mysqlx.Resultset
Imports Org.BouncyCastle.Crypto.Macs

Public Class frmCreateDeftaParts
    Dim dtCompanyCode As New DataTable
    Dim dtCustomerPlantCode As New DataTable
    Dim dtProductCode As New DataTable
    Dim conString As String = ""
    Const Coma = ","
    Const ComillaSimple = "'"
    Private Sub frmCreateDeftaParts_Load(sender As Object, e As EventArgs) Handles MyBase.Load
        get_dtCompanyCode()
        get_dtCustomerPlantCode()
        get_dtProductCode()
        load_ComboBoxes()
        ' Asignar el DataTable al ComboBox
        cbCompanyCode.DataSource = dtCompanyCode
        cbCompanyCode.DisplayMember = "CompanyCode" ' Columna a mostrar
        cbCompanyCode.ValueMember = "CompanyCode"     ' Columna con el valor real
    End Sub
    Private Sub get_dtCompanyCode()

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode " _
                                                        & " FROM DeftaParts ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCompanyCode.Clear()
                        sda.Fill(dtCompanyCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try

    End Sub
    Private Sub get_dtCustomerPlantCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, CustomerPlantCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY CustomerPlantCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtCustomerPlantCode.Clear()
                        sda.Fill(dtCustomerPlantCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub
    Private Sub get_dtProductCode()
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT CompanyCode, ProductCode " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY ProductCode ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtProductCode.Clear()
                        sda.Fill(dtProductCode)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub cbCompanyCode_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbCompanyCode.SelectedIndexChanged
        If (cbCompanyCode.SelectedIndex <> -1) Then
            Dim row() As DataRow
            Dim SelectSentence As String = "CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple
            row = dtProductCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbProductCode.DataSource = row.CopyToDataTable
                cbProductCode.DisplayMember = "ProductCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
            row = dtCustomerPlantCode.Select(SelectSentence)
            ' Asignar el DataTable al ComboBox
            If (row.Length > 0) Then
                cbCustomerPlantCode.DataSource = row.CopyToDataTable
                cbCustomerPlantCode.DisplayMember = "CustomerPlantCode" ' Columna a mostrar
                ' cbProductCode.ValueMember = "ProductCode"     ' Columna con el valor real

            End If
        End If



    End Sub
    Private Sub load_ComboBoxes()
        cbPosition.Items.Clear()
        cbProductSegment.Items.Clear()
        cbKAM.Items.Clear()
        cbBU.Items.Clear()
        cbSubProductFamily.Items.Clear()
        cbProductFamily.Items.Clear()
        cbActivity.Items.Clear()
        cbVehicleDeftaId.Items.Clear()



        Dim dtResultados As New DataTable
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT ProductSegment " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY ProductSegment ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbProductSegment.Items.Add(row("ProductSegment"))
        Next

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT KAM " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY KAM ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbKAM.Items.Add(row("KAM"))
        Next

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT BU " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY BU ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbBU.Items.Add(row("BU"))
        Next
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT SubProductFamily " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY SubProductFamily ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbSubProductFamily.Items.Add(row("SubProductFamily"))
        Next
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT ProductFamily " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY ProductFamily ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbProductFamily.Items.Add(row("ProductFamily"))
        Next
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT Activity " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY Activity ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbActivity.Items.Add(row("Activity"))
        Next
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT VehicleDeftaId " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY VehicleDeftaId ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbVehicleDeftaId.Items.Add(row("VehicleDeftaId"))
        Next

        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT DISTINCT Position " _
                                                        & " FROM DeftaParts " _
                                                        & " ORDER BY Position ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        For Each row In dtResultados.Rows
            cbPosition.Items.Add(row("Position"))
        Next
    End Sub

    Private Sub bttSave_Click(sender As Object, e As EventArgs) Handles bttSave.Click
        Dim nuevoTextBox As New System.Windows.Forms.TextBox

        ' 2. Configurar sus propiedades
        nuevoTextBox.Name = "TextBoxDinamico_" & DateTime.Now.Second ' Nombre único
        nuevoTextBox.Location = New Point(50, 50) ' Posición (X, Y)
        nuevoTextBox.Size = New Size(200, 25) ' Tamaño (Ancho, Alto)
        nuevoTextBox.Text = "¡Soy un TextBox creado en tiempo de ejecución!"
        nuevoTextBox.Multiline = True ' Para permitir múltiples líneas
        nuevoTextBox.ScrollBars = ScrollBars.Vertical
        Dim dtResultados As New DataTable
        Me.Cursor = Cursors.WaitCursor
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM DeftaParts " _
                                                & " WHERE CompanyCode = " & ComillaSimple & cbCompanyCode.Text & ComillaSimple _
                                                & " AND CustomerPlantCode = " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple _
                                                & " AND ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple _
                                                & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            If (dtResultados.Rows.Count = 0) Then
                Dim InsertSentence = "INSERT INTO  DeftaParts " _
                                        & " (CompanyCode, CustomerPlantCode, ProductCode, CustomerPlantName, CustomerProductCode,  " _
                                        & " ProductName, MGFGroup, MGFSite, VehicleDeftaId, Activity, ProductFamily, SubProductFamily, BU, KAM, ProductSegment, Position, " _
                                        & " CreatedDate)" _
                                        & " VALUES ( " _
                                        & ComillaSimple & cbCompanyCode.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbProductCode.Text & ComillaSimple & Coma _
                                        & ComillaSimple & txtCustomerPlantName.Text & ComillaSimple & Coma _
                                        & ComillaSimple & txtCustomerProductCode.Text & ComillaSimple & Coma _
                                        & ComillaSimple & txtProductName.Text & ComillaSimple & Coma _
                                        & ComillaSimple & txtMGFGroup.Text & ComillaSimple & Coma _
                                        & ComillaSimple & txtMGFSite.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbVehicleDeftaId.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbActivity.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbProductFamily.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbSubProductFamily.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbBU.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbKAM.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbProductSegment.Text & ComillaSimple & Coma _
                                        & ComillaSimple & cbPosition.Text & ComillaSimple & Coma _
                                        & ComillaSimple & Today().ToString("yyyy/MM/dd") & ComillaSimple _
                                        & " )" _
                                        & ""

                Dim RecordUpdated = DataBaseUpdate(InsertSentence)
                If (Not RecordUpdated) Then
                    MsgBox("Error insert record on Defta Parts", MsgBoxStyle.Critical)
                Else
                    For Each control In grpPartInformation.Controls
                        If TypeOf control Is System.Windows.Forms.TextBox Then
                            DirectCast(control, System.Windows.Forms.TextBox).Clear()
                        ElseIf TypeOf control Is System.Windows.Forms.ComboBox Then
                            DirectCast(control, System.Windows.Forms.ComboBox).SelectedIndex = -1
                        End If
                    Next
                    MsgBox("New record insert into Defta Parts", MsgBoxStyle.Information)
                End If
            Else
                MsgBox("This part exist on DEFTA database. Review the data.", MsgBoxStyle.Critical)

            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        Me.Cursor = Cursors.Default
    End Sub

    Private Sub btGetCustomerPlantData_Click(sender As Object, e As EventArgs) Handles btGetCustomerPlantData.Click
        Dim dtResultados As New DataTable
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM DeftaParts " _
                                                & " WHERE CustomerPlantCode = " & ComillaSimple & cbCustomerPlantCode.Text & ComillaSimple _
                                                & " LIMIT 1" _
                                                & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        If (dtResultados.Rows.Count > 0) Then
            txtCustomerPlantName.Text = dtResultados.Rows(0)("CustomerPlantName")
            txtMGFGroup.Text = dtResultados.Rows(0)("MGFGroup")
            txtMGFSite.Text = dtResultados.Rows(0)("MGFSite")

        End If
    End Sub

    Private Sub btGetProductData_Click(sender As Object, e As EventArgs) Handles btGetProductData.Click
        Dim dtResultados As New DataTable
        Try
            Me.Cursor = Cursors.WaitCursor
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                & " FROM DeftaParts " _
                                                & " WHERE ProductCode = " & ComillaSimple & cbProductCode.Text & ComillaSimple _
                                                & " LIMIT 1" _
                                                & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtResultados.Clear()
                        sda.Fill(dtResultados)
                    End Using
                End Using
            End Using
            Me.Cursor = Cursors.Default
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        If (dtResultados.Rows.Count > 0) Then
            txtProductName.Text = dtResultados.Rows(0)("ProductName")
            txtCustomerProductCode.Text = dtResultados.Rows(0)("CustomerProductCode")
            cbVehicleDeftaId.Text = dtResultados.Rows(0)("VehicleDeftaId")
            cbActivity.Text = dtResultados.Rows(0)("Activity")
            cbProductFamily.Text = dtResultados.Rows(0)("ProductFamily")
            cbSubProductFamily.Text = dtResultados.Rows(0)("SubProductFamily")
            cbBU.Text = dtResultados.Rows(0)("BU")
            cbKAM.Text = dtResultados.Rows(0)("KAM")
            cbProductSegment.Text = dtResultados.Rows(0)("ProductSegment")
            cbPosition.Text = dtResultados.Rows(0)("Position")
        End If
    End Sub
    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand(Sentence, con)
                    con.Open()
                    cmd.ExecuteNonQuery()
                    con.Close()
                End Using
            End Using
            Return True
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try


    End Function



End Class